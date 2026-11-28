// 部署期由入口页注入：basePath 是入口前缀（资源/接口都挂在它下面），
// venue 是场地代号（决定 localStorage 存档命名空间，与入口前缀解耦）。
const fallback = { basePath: '', venue: 'default' }
export const config = typeof window !== 'undefined' && window.TIDE_RELAY ? window.TIDE_RELAY : fallback
