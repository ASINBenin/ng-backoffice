angular
    .module('BackofficeApp', ['ngMaterial', 'ngAnimate', 'toastr', 'ui.router', 'gettext', 'ngResource',
        'LocalStorageModule', 'md.data.table', 'ncy-angular-breadcrumb', 'ngFileUpload',
        'ui.tree', 'ngMessages', 'ngSanitize', 'AnrModule'])
    .config(['$mdThemingProvider', '$stateProvider', '$urlRouterProvider', 'localStorageServiceProvider',
             '$httpProvider', '$breadcrumbProvider', '$provide', 'gettext', '$mdAriaProvider', '$locationProvider',
             '$mdDateLocaleProvider',
        function ($mdThemingProvider, $stateProvider, $urlRouterProvider, localStorageServiceProvider,
                  $httpProvider, $breadcrumbProvider, $provide, gettext, $mdAriaProvider, $locationProvider,
                  $mdDateLocaleProvider) {
            // Store the state provider to be allow controllers to inject their routes
            window.$stateProvider = $stateProvider;

            $mdThemingProvider.theme('default')
                .primaryPalette('blue')
                .accentPalette('amber');

            // Keep copied with default - allow commonization of theme declarations with the front in ANR module
            $mdThemingProvider.theme('light')
                .primaryPalette('blue')
                .accentPalette('amber');

            $urlRouterProvider.otherwise('/');

            // Globally disables all ARIA warnings.
            $mdAriaProvider.disableWarnings();

            // Date pickers : jj/mm/aaaa, semaine du lundi ; noms des mois et des jours traduits au lancement (run)
            var pad = function (n) { return (n < 10 ? '0' : '') + n; };
            $mdDateLocaleProvider.firstDayOfWeek = 1;
            $mdDateLocaleProvider.formatDate = function (date) {
                if (!(date instanceof Date) || isNaN(date.getTime())) {
                    return '';
                }
                return pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + '/' + date.getFullYear();
            };
            $mdDateLocaleProvider.parseDate = function (text) {
                var parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((text || '').trim());
                if (!parts) {
                    return new Date(NaN);
                }
                var date = new Date(+parts[3], parts[2] - 1, +parts[1]);
                // 31/02/2026 refusé au lieu de devenir le 3 mars
                return date.getDate() === +parts[1] && date.getMonth() === parts[2] - 1 ? date : new Date(NaN);
            };
            $mdDateLocaleProvider.isDateComplete = function (text) {
                return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test((text || '').trim());
            };

            localStorageServiceProvider
                .setStorageType('localStorage');

            $breadcrumbProvider.setOptions({
                template: '<div><span ng-repeat="step in steps" ng-class="{active: $last}" ng-switch="$last || !!step.abstract"><a ng-switch-when="false" href="{{step.ncyBreadcrumbLink}}">{{step.ncyBreadcrumbLabel}}</a><span ng-switch-when="false"> <md-icon>chevron_right</md-icon> </span><span ng-switch-when="true">{{step.ncyBreadcrumbLabel}}</span></span></div>'
            });

            $locationProvider.hashPrefix('');

            $stateProvider.state('login', {
                url: "/",
                views: {
                    "main": {templateUrl: "views/login.html"}
                }
            }).state('passwordforgotten', {
                url: "/passwordforgotten/:token",
                views: {
                    "main": {templateUrl: "views/passwordforgotten.html"}
                }
            }).state('ssoLanding', {
                url: "/sso-landing",
                views: {
                    "main": {templateUrl: "views/sso.landing.html"}
                }
            }).state('main', {
                url: "/backoffice",
                redirectTo: 'main.kb_mgmt.info_risk',
                views: {
                    "main": {templateUrl: "views/index.backoffice.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Home"|translate}}'
                }
            }).state('main.account', {
                url: "/account",
                views: {
                    "main@main": {templateUrl: "views/account.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Account"|translate}}'
                }
            }).state('main.admin', {
                url: "/admin",
                views: {},
                ncyBreadcrumb: {
   		    label: '{{"Administration"|translate}}'
                }
            }).state('main.admin.users', {
                url: "/users",
                views: {
                    "main@main": {templateUrl: "views/users.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Manage users"|translate}}'
                }
            }).state('main.admin.servers', {
                url: "/servers",
                views: {
                    "main@main": {templateUrl: "views/servers.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Manage servers"|translate}}'
                }
            }).state('main.admin.campaigns', {
                url: "/campaigns",
                views: {
                    "main@main": {templateUrl: "views/campaigns.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Campaigns"|translate}}'
                }
            }).state('main.admin.campaign', {
                url: "/campaigns/:campaignId",
                views: {
                    // Controller on the view scope: the breadcrumb reads the campaign label there
                    "main@main": {
                        templateUrl: "views/campaign.detail.admin.html",
                        controller: 'BackofficeAdminCampaignDetailCtrl'
                    }
                },
                ncyBreadcrumb: {
                    label: '{{campaign.label || ("Campaign"|translate)}}',
                    parent: 'main.admin.campaigns'
                }
            }).state('main.admin.submission', {
                url: "/submissions/:submissionId?clientId",
                views: {
                    // Controller on the view scope: the breadcrumb reads the analysis label there
                    "main@main": {
                        templateUrl: "views/submission.review.admin.html",
                        controller: 'BackofficeAdminSubmissionReviewCtrl'
                    }
                },
                ncyBreadcrumb: {
                    label: '{{submission.analysisLabel || ("Report"|translate)}}'
                }
            }).state('main.admin.submissions', {
                url: "/submissions",
                views: {
                    "main@main": {templateUrl: "views/submissions.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Reports outside any campaign"|translate}}'
                }
            }).state('main.admin.statistics', {
                url: "/statistics",
                views: {
                    "main@main": {templateUrl: "views/inter_entity_statistics.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Statistics"|translate}}'
                }
            }).state('main.admin.logs', {
                url: "/logs",
                views: {
                    "main@main": {templateUrl: "views/logs.admin.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Actions history"|translate}}'
                }
            }).state('main.client_mgmt', {
                url: "/client",
                views: {
                    "main": {templateUrl: "views/index.client_mgmt.html"}
                },
                ncyBreadcrumb: {
                    label: '{{"Client management"|translate}}'
                }
            }).state('main.kb_mgmt', {
                url: "/kb",
                redirectTo: 'main.kb_mgmt.info_risk',
                ncyBreadcrumb: {
                    label: '{{"KB management"|translate}}'
                },
            }).state('main.kb_mgmt.info_risk', {
                url: '/info/:tab/:showid',
                params: { tab: { dynamic: true, value: 'assets' },showid: { dynamic: true, value: null }},
                views: {
                    'main@main': {templateUrl: 'views/info_risk.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Information risks"|translate}}'
                }
            }).state('main.kb_mgmt.info_risk.object', {
                url: '/object/:objectId',
                views: {
                    'main@main': {templateUrl: 'views/anr/object.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Object details"|translate}}'
                }
            }).state('main.kb_mgmt.models', {
                url: '/models',
                views: {
                    'main@main': {templateUrl: 'views/models.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Models"|translate}}'
                }
            }).state('main.kb_mgmt.risk_sources', {
                url: '/risk-sources',
                views: {
                    'main@main': {templateUrl: 'views/risk_sources.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Risk Sources"|translate}}'
                }
            }).state('main.kb_mgmt.reassessment_triggers', {
                url: '/reassessment-triggers',
                views: {
                    'main@main': {templateUrl: 'views/reassessment_triggers.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Reassessment trigger criteria"|translate}}'
                }
            }).state('main.kb_mgmt.models.details', {
                url: '/:modelId',
                views: {
                    'main@main': {templateUrl: 'views/anr/anr.layout.html'},
                    'anr@main.kb_mgmt.models.details': {templateUrl: 'views/anr/anr.home.html'}
                },
                ncyBreadcrumb: {
                    skip: true
                }
            }).state('main.kb_mgmt.models.details.object', {
                url: '/object/:objectId',
                views: {
                    'anr@main.kb_mgmt.models.details': {templateUrl: 'views/anr/object.html'}
                },
                ncyBreadcrumb: {
                    skip: true
                }
            }).state('main.kb_mgmt.models.details.instance', {
                url: '/inst/:instId',
                views: {
                    'anr@main.kb_mgmt.models.details': {templateUrl: 'views/anr/anr.instance.html'}
                },
                ncyBreadcrumb: {
                    skip: true
                }
            }).state('main.kb_mgmt.op_risk', {
                url: '/op/:tab',
                params: { tab: { dynamic: true, value: 'tags' }},
                views: {
                    'main@main': {templateUrl: 'views/op_risk.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Operational risks"|translate}}'
                }
            }).state('main.kb_mgmt.deliveries_models', {
                url: '/deliveriesmodels',
                views: {
                    'main@main': {templateUrl: 'views/deliveries_models.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Deliverable templates"|translate}}'
                }
            }).state('main.kb_mgmt.questions', {
                url: '/questions',
                views: {
                    'main@main': {templateUrl: 'views/questions.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Questions of trends assessment"|translate}}'
                }
            }).state('main.kb_mgmt.analysis_guides', {
                url: '/guides',
                views: {
                    'main@main': {templateUrl: 'views/analysis_guides.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Helpful informations"|translate}}'
                }
            }).state('main.kb_mgmt.analysis_guides.items', {
                url: '/:guideId',
                views: {
                    'main@main': {templateUrl: 'views/items.analysis_guides.kb_mgmt.html'}
                },
                ncyBreadcrumb: {
                    label: '{{"Guide contents"|translate}}'
                }
            });

            $provide.factory('monarcHttpInter', ['$injector', function ($injector) {
                return {
                    'request': function (config) {
                        // UserService depends on $http, which causes a circular dependency inside a $http interceptor
                        var UserService = $injector.get('UserService');
                        var $http = $injector.get('$http');

                        if (!UserService.isAuthenticated()) {
                            UserService.reauthenticate();
                        }


                        if (UserService.isAuthenticated()) {
                            config.headers.token = UserService.getToken();
                        }

                        return config;
                    },

                    'responseError': function (response) {
                        let i;
                        var ErrorService = $injector.get('ErrorService');

                        if (response.status === 400) {
                            for (i = 0; i < response.data.errors.length; ++i) {
                                const messages = response.data.errors[i];
                                let validationErrors = '';
                                if (messages.hasOwnProperty('row')) {
                                    // TODO: 1. Translation, 2. New lines after the messages or use a file template.
                                    // gettextCatalog.getString('Validation errors in row')
                                    validationErrors += 'Validation errors in row' + ' #'
                                      + messages.row + "\r\n";
                                } else {
                                    validationErrors += 'Input data validation errors: \r\n';
                                }
                                if (messages.hasOwnProperty('validationErrors')) {
                                    for (const [field, fieldMessage] of Object.entries(messages.validationErrors)) {
                                        validationErrors += '[' + field + "] :\r\n";
                                        for (const message of fieldMessage) {
                                            validationErrors += '- ' + message + "\r\n";
                                        }
                                    }
                                }
                                ErrorService.notifyError(validationErrors);
                            }
                        } else if (response.status === 401) {
                            const state = $injector.get('$state');
                            if (state.current.name !== 'passwordforgotten' && state.current.name !== 'ssoLanding' && state.current.name !== '') {
                                state.transitionTo('login');
                            }
                        } else if (response.status === 403) {
                            const resourceUrl = response.config.url;
                            if (resourceUrl) {
                                ErrorService.notifyError('This resource is forbidden: ' + resourceUrl);
                            } else {
                                ErrorService.notifyError('Unauthorized operation occurred.');
                            }
                        } else if (response.status === 412) {
                            // Human-readable error, with translation support
                            for (i = 0; i < response.data.errors.length; ++i) {
                                ErrorService.notifyError(response.data.errors[i].message);
                            }
                        } else if (response.status >= 400 && response.config.url.indexOf('auth') < 0) {
                            var message = response.status;
                            var url = response.config.url;

                            // Either get our own custom error message, or Zend default error message
                            if (response.data && response.data.message) {
                                message = response.data.message;
                            } else if (response.data && response.data.errors && response.data.errors.length > 0) {
                                message = response.data.errors[0].message;
                            }

                            if (url.indexOf('?') > 0) {
                                url = url.substring(0, url.indexOf('?'));
                            }

                            ErrorService.notifyFetchError(url, message + " (" + response.status + ")");
                        }

                        var $q = $injector.get('$q');
                        return $q.reject(response);
                    }
                }
            }]);
            $httpProvider.interceptors.push('monarcHttpInter');
        }]).
    run(['ConfigService', 'UserService', 'gettextCatalog', '$rootScope', '$mdDateLocale', 'gettext',
        function (ConfigService, UserService, gettextCatalog, $rootScope, $mdDateLocale, gettext) {
            $rootScope.OFFICE_MODE = 'BO';

            ConfigService.loadConfig(function () {
                $rootScope.languages = ConfigService.getLanguages();
                $rootScope.uiLanguages = ConfigService.getUiLanguages();
                var uiLang = UserService.getUiLanguage();
                $rootScope.mospApiUrl = ConfigService.getMospApiUrl();
                $rootScope.appVersion = ConfigService.getVersion();
                $rootScope.currentYear = new Date().getFullYear();

                if (uiLang === undefined || uiLang === null) {
                    gettextCatalog.setCurrentLanguage('en');
                    $rootScope.uiLanguage = 'gb';
                } else {
                    var uiLanguage = ConfigService.getUiLanguage(uiLang);
                    gettextCatalog.setCurrentLanguage(uiLanguage.code);
                    $rootScope.uiLanguage = uiLanguage.flag;
                }

                $rootScope.updatePaginationLabels();
            });

            $rootScope._langField = function (obj, field) {
                if (!obj) {
                    return '';
                } else {
                    var dataLanguage = UserService.getDataLanguage();
                    if (!field) {
                        return obj + (dataLanguage ? dataLanguage : ConfigService.getDefaultLanguageIndex());
                    } else {
                        if (!obj[field + dataLanguage] || obj[field + dataLanguage] === '') {
                            return obj[field + ConfigService.getDefaultLanguageIndex()];
                        } else {
                            return obj[field + dataLanguage];
                        }
                    }
                }
            };

            $rootScope.range = function (x,y) {
                var out = [];
                for (var i = x; i <= y; ++i) {
                    out.push(i);
                }
                return out;
            };

            $rootScope.getUrlAnrId = function () {
                // Stub, used only in FO
                return undefined;
            };

            // Setup dialog-specific scope based on the rootScope. This is mostly used to have access to _langField
            // in dialog views as well without having to manually declare it every time. We clone the scope so that
            // dialog have their distinct scope and avoid editing the parent one.
            $rootScope.$dialogScope = $rootScope.$new();

            var dateNames = {
                months: [gettext('January'), gettext('February'), gettext('March'), gettext('April'), gettext('May'),
                    gettext('June'), gettext('July'), gettext('August'), gettext('September'), gettext('October'),
                    gettext('November'), gettext('December')],
                shortMonths: [gettext('Jan'), gettext('Feb'), gettext('Mar'), gettext('Apr'), gettext('May'),
                    gettext('Jun'), gettext('Jul'), gettext('Aug'), gettext('Sep'), gettext('Oct'), gettext('Nov'),
                    gettext('Dec')],
                days: [gettext('Sunday'), gettext('Monday'), gettext('Tuesday'), gettext('Wednesday'),
                    gettext('Thursday'), gettext('Friday'), gettext('Saturday')],
                shortDays: [gettext('Sun'), gettext('Mon'), gettext('Tue'), gettext('Wed'), gettext('Thu'),
                    gettext('Fri'), gettext('Sat')]
            };

            // Method to update pagination labels globally when switching language in account settings
            $rootScope.updatePaginationLabels = function () {
                $rootScope.paginationLabels = {
                    page: gettextCatalog.getString('Page:'),
                    rowsPerPage: gettextCatalog.getString('Rows per page:'),
                    of: gettextCatalog.getString('of')
                }
                // Calendriers des date pickers, dans la langue de l'interface
                angular.forEach(dateNames, function (names, key) {
                    $mdDateLocale[key] = names.map(function (name) {
                        return gettextCatalog.getString(name);
                    });
                });
            }

            $rootScope.updatePaginationLabels();

            //Handle rejection when close/ESC a $mdDialog
            $rootScope.handleRejectionDialog = function(reject) {
              if(reject !== undefined) throw reject;
            }

            //Get language code by index
            $rootScope.getLanguageCode = function(index) {
              return $rootScope.languages[index].code;
            }
        }
    ]);
