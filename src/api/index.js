// Backend services publish OpenAPI 3.0.3 specs at GET /openapi.yaml (with shared schemas at
// GET /common.yaml) and under internal/api/openapi/ in https://github.com/jurgisjaska/binbogami.
import appApi from '@/api/app.js'
import authApi from '@/api/auth.js'
import financeApi from '@/api/finance.js'
import receiptApi from '@/api/receipt.js'
import userApi from '@/api/user.js'

export { appApi, authApi, financeApi, receiptApi, userApi }
