const NETLIFY_DEPLOY_CONTEXTS = [
    "production",
    "deploy-preview",
    "branch-deploy"
];

module.exports = function isProduction() {
    return process.env.NODE_ENV === "production" ||
        NETLIFY_DEPLOY_CONTEXTS.includes(process.env.CONTEXT);
};
