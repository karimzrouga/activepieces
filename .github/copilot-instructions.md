# Activepieces Copilot Instructions

**Activepieces** is an open-source workflow automation platform like Zapier. This guide helps AI agents be productive in the codebase.

## Architecture Overview

### Core Structure
- **Monorepo**: Uses Nx (configured in `nx.json`) with workspaces: `packages/*` (apps/libraries)
- **Key packages**:
  - `packages/server/api` - NestJS/Fastify backend (TypeORM + PostgreSQL/SQLite)
  - `packages/engine` - Execution engine for running flows
  - `packages/pieces/**` - Community & custom integrations (280+ pieces as npm packages)
  - `packages/react-ui` - Frontend UI
  - `packages/shared` - Shared types across packages

### Data Model & Entities
- **Platform** → owns multiple **Projects**
- **Project** → contains **Flows**, **Folders**, **Tables**, **AppConnections**
- **Flow** → has **FlowVersions**, **Runs**, **Triggers/Steps**
- **Pieces** → Actions/Triggers available in flows (TypeScript npm packages in `/pieces/community`)
- Uses **TypeORM** with PostgreSQL/SQLite. EntitySchemas in `src/app/*/entity.ts` files

## Development Workflows

### Build System
- **Build**: `npm run build` (Nx esbuild, parallelized)
- **Dev**: `npm run dev` (runs API + Engine + React UI in parallel)
- **Tests**: `nx test <package>` (Jest, configured in `jest.config.ts`)
- **Linting**: `nx lint <package> --fix` (ESLint)

### Database
- **Migrations**: `npx nx db-migration server-api -- --name migration-name`
- **Connection**: `packages/server/api/src/database/database-connection.ts` (configures all entities)
- **Repo Pattern**: Use `repoFactory<T>(EntityClass)` to get TypeORM repository (see `project-service.ts` for pattern)

## Code Patterns & Conventions

### API Controllers (Fastify)
Controllers use **Fastify plugin pattern** with **TypeBox** for schema validation:

```typescript
// Controller pattern (packages/server/api/src/app/project/project-controller.ts)
export const projectController: FastifyPluginAsyncTypebox = async (fastify) => {
    fastify.get('/:id', {
        config: {
            security: securityAccess.project([PrincipalType.USER], undefined, {
                type: ProjectResourceType.PARAM,
                paramKey: 'id',
            }),
        },
        schema: { /* TypeBox schema */ }
    }, async (request) => {
        // Handler - request.projectId injected by auth middleware
    })
}
```

**Key traits**:
- Controllers are Fastify plugins registered in module files
- Security via `securityAccess` (middleware at `core/security/v2/`)
- Use TypeBox `Type.*` for schemas (strict typing)
- Return raw data (no serialization layer)

### Service Layer
Services use **factory repo pattern** with static methods:

```typescript
// Pattern (packages/server/api/src/app/project/project-service.ts)
export const projectRepo = repoFactory(ProjectEntity)

export const projectService = {
    async create(params: CreateParams): Promise<Project> { },
    async getOne(projectId: ProjectId): Promise<Project | null> { },
    async update(projectId: ProjectId, request: UpdateParams): Promise<Project> { },
}
```

**Key traits**:
- Single exported object with async methods
- Direct TypeORM queries (no transaction wrapper unless needed)
- Validation/authorization in service (throw `ActivepiecesError`)
- Hooks pattern: `projectHooks.get(logger).postCreate(project)` for side-effects

### Authorization
Use `securityAccess` helpers in controller configs:
- `securityAccess.project([...principals])` - project-level resource access
- `securityAccess.publicPlatform([...principals])` - platform-level, requires auth
- `securityAccess.platformAdminOnly([...principals])` - admin only
- `securityAccess.public()` - no auth required

Principal types: `USER`, `SERVICE`, `ENGINE`, `ANONYMOUS`

### Type Safety
- Use **shared types** from `@activepieces/shared` (types/*.ts)
- Type IDs as branded types: `ProjectId = ApId` (from `shared/src/lib/common/id.ts`)
- Use `apId()` to generate IDs, not `uuid()`
- Handle `null` carefully with `isNil()`, `spreadIfDefined()` helpers

## Pieces Framework

### Structure
Each piece in `packages/pieces/community/<piece-name>/`:
- `index.ts` - exports piece definition
- `lib/` - implementation (actions, triggers, client)
- `package.json` - metadata

### Creating Pieces
```typescript
import { createPiece, Property, Trigger, Action } from '@activepieces/pieces-framework'

export const myPiece = createPiece({
    displayName: "My Integration",
    pieces: [
        myAction(),
        myTrigger(),
    ]
})

const myAction = createAction({
    name: 'my_action',
    displayName: 'Do Something',
    props: {
        param1: Property.ShortText({ displayName: 'Param' }),
    },
    async run(context) {
        return context.propsValue.param1
    }
})
```

Pieces are published to npm and available as MCP servers for LLMs.

## Testing
- **Jest** configured in `jest.config.ts`
- Tests run with `nx test <package>`
- Mocks use factory functions, not static mocks
- Database tests use in-memory SQLite or test database

## Common Import Paths
```typescript
// Shared types (across packages)
import { Project, Flow, ApId, ErrorCode } from '@activepieces/shared'

// Server-shared (backend-specific)
import { ProjectResourceType, securityAccess } from '@activepieces/server-shared'

// Database
import { databaseConnection } from '../database/database-connection'
import { repoFactory } from '../core/db/repo-factory'

// Pieces framework
import { createPiece, Property, Action } from '@activepieces/pieces-framework'
```

## Quick Debugging Tips
- **Project not found errors**: Check `projectService.getOne()` returns `null`, not thrown
- **Auth failures**: Verify `securityAccess` config + `PrincipalType` in controller
- **Entity relation issues**: Confirm relation config in entity schema matches opposite entity
- **Piece not loading**: Check npm package name matches expected path in community pieces

## Project Layout Guide
```
packages/server/api/src/app/
├── project/              # Project CRUD
├── flows/                # Flow + versions + runs
├── pieces/               # Piece metadata + registry
├── platform/             # Platform (multi-tenant)
├── authentication/       # Auth + users + identities
├── core/
│   ├── db/              # Repository factory, transactions
│   ├── security/        # Auth middleware, access control
│   └── ...
└── database/            # Database connection, entities
```

## Conventions to Maintain
1. Use **existing patterns** before introducing new approaches
2. **TypeBox schemas** for all APIs (strict validation)
3. **Service methods** static/exported as objects (not classes)
4. **Error handling**: throw `ActivepiecesError` with `ErrorCode`
5. **Database**: Use `repoFactory` + direct TypeORM, no ORMs wrappers
6. **Async/await** throughout (no callbacks)
