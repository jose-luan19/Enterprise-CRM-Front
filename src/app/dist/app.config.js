"use strict";
exports.__esModule = true;
exports.appConfig = void 0;
var core_1 = require("@angular/core");
var router_1 = require("@angular/router");
var app_config_1 = require("@core/config/app-config");
var environment_1 = require("@env/environment");
var app_routes_1 = require("./app.routes");
exports.appConfig = {
    providers: [
        core_1.provideBrowserGlobalErrorListeners(),
        router_1.provideRouter(app_routes_1.routes),
        app_config_1.provideAppConfig(environment_1.environment),
    ]
};
