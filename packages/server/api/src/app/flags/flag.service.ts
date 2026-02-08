import { AppSystemProp, apVersionUtil, webhookSecretsUtils } from '@activepieces/server-shared'
import { ApEdition, ApFlagId, ExecutionMode, Flag } from '@activepieces/shared'
import { repoFactory } from '../core/db/repo-factory'
import { domainHelper } from '../ee/custom-domains/domain-helper'
import { FlagEntity } from './flag.entity'
import { defaultTheme } from './theme'
import { system } from '../helper/system/system'

const flagRepo = repoFactory(FlagEntity)

export const flagService = {
    save: async (flag: FlagType): Promise<Flag> => {
        return flagRepo().save({
            id: flag.id,
            value: true
        })
    },

    async getOne(flagId: ApFlagId): Promise<Flag | null> {
        return flagRepo().findOneBy({ id: flagId })
    },

    async getAll(): Promise<Flag[]> {
        const flags: Flag[] = []
        const now = new Date().toISOString()
        const created = now
        const updated = now

        const currentVersion = await apVersionUtil.getCurrentRelease()
        const latestVersion = await apVersionUtil.getLatestRelease()

        flags.push(
            {
                id: ApFlagId.ENVIRONMENT,
                value: system.get(AppSystemProp.ENVIRONMENT),
                created,
                updated,
            },
            {
                id: ApFlagId.EDITION,
                value: ApEdition.ENTERPRISE,
                created,
                updated,
            },
            {
                id: ApFlagId.SHOW_POWERED_BY_IN_FORM,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.CLOUD_AUTH_ENABLED,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.EMAIL_AUTH_ENABLED,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.PRIVATE_PIECES_ENABLED,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.SHOW_COMMUNITY,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.TELEMETRY_ENABLED,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.ENABLE_FLOW_ON_PUBLISH,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.CAN_CONFIGURE_AI_PROVIDER,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.CAN_BUY_AI_CREDITS,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.CAN_BUY_ACTIVE_FLOWS,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.SHOW_PROJECT_MEMBERS,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.SHOW_BILLING_PAGE,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.SHOW_BILLING_LIMITS_ON_SIDEBAR,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.PRIVACY_POLICY_URL,
                value: 'https://www.activepieces.com/privacy',
                created,
                updated,
            },
            {
                id: ApFlagId.TERMS_OF_SERVICE_URL,
                value: 'https://www.activepieces.com/terms',
                created,
                updated,
            },
            {
                id: ApFlagId.CURRENT_VERSION,
                value: currentVersion,
                created,
                updated,
            },
            {
                id: ApFlagId.LATEST_VERSION,
                value: latestVersion,
                created,
                updated,
            },
            {
                id: ApFlagId.THEME,
                value: defaultTheme,
                created,
                updated,
            },
            {
                id: ApFlagId.PUBLIC_URL,
                value: 'http://localhost:3000',
                created,
                updated,
            },
            {
                id: ApFlagId.WEBHOOK_URL_PREFIX,
                value: 'http://localhost:3000/api/v1/webhooks',
                created,
                updated,
            },
            {
                id: ApFlagId.ALLOW_NPM_PACKAGES_IN_CODE_STEP,
                value: true,
                created,
                updated,
            },
            {
                id: ApFlagId.PIECES_SYNC_MODE,
                value: 'sync',
                created,
                updated,
            },
            {
                id: ApFlagId.MAX_FILE_SIZE_MB,
                value: system.getNumber(AppSystemProp.MAX_RECORDS_PER_TABLE),
                created,
                updated,
            },
            {
                id: ApFlagId.MAX_FIELDS_PER_TABLE,
                value: system.getNumber(AppSystemProp.MAX_FIELDS_PER_TABLE),
                created,
                updated,
            },
            {
                id: ApFlagId.MAX_RECORDS_PER_TABLE,
                value: system.getNumber(AppSystemProp.MAX_RECORDS_PER_TABLE),
                created,
                updated,
            },
            {
                id: ApFlagId.EXECUTION_DATA_RETENTION_DAYS,
                value: system.getNumber(AppSystemProp.EXECUTION_DATA_RETENTION_DAYS),

                created,
                updated,
            },
            {
                id: ApFlagId.FLOW_RUN_TIME_SECONDS,
                            value: system.getNumberOrThrow(AppSystemProp.FLOW_TIMEOUT_SECONDS),

                created,
                updated,
            },
            {
                id: ApFlagId.FLOW_RUN_MEMORY_LIMIT_KB,
                             value: system.getNumber(AppSystemProp.SANDBOX_MEMORY_LIMIT),

                created,
                updated,
            },
            {
                id: ApFlagId.PAUSED_FLOW_TIMEOUT_DAYS,
                value: system.getNumber(AppSystemProp.PAUSED_FLOW_TIMEOUT_DAYS),
                created,
                updated,
            },
            {
                id: ApFlagId.WEBHOOK_TIMEOUT_SECONDS,
                                value: system.getNumber(AppSystemProp.WEBHOOK_TIMEOUT_SECONDS),

                created,
                updated,
            },
            {
                id: ApFlagId.SUPPORTED_APP_WEBHOOKS,
                value: ['github', 'slack', 'notion', 'webflow'],
                created,
                updated,
            },
            {
                id: ApFlagId.TEMPLATES_CATEGORIES,
                value: ['automation', 'marketing', 'data', 'ai'],
                created,
                updated,
            },
            {
                id: ApFlagId.USER_CREATED,
                value: true,
                created,
                updated,
            }
        )

        return flags
    },

    aiCreditsEnabled(): boolean {
        return true
    },
}

export type FlagType =
    | BaseFlagStructure<ApFlagId.PUBLIC_URL, string>
    | BaseFlagStructure<ApFlagId.TELEMETRY_ENABLED, boolean>
    | BaseFlagStructure<ApFlagId.USER_CREATED, boolean>
    | BaseFlagStructure<ApFlagId.WEBHOOK_URL_PREFIX, string>
    | BaseFlagStructure<ApFlagId.TEMPLATES_CATEGORIES, string[]>

type BaseFlagStructure<K extends ApFlagId, V> = {
    id: K
    value: V
}
