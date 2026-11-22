(function () {

        angular
            .module('BackofficeApp')
            .factory('UserService', [
                '$rootScope', '$http', '$q', 'localStorageService', 'ConfigService', 'gettextCatalog',
                UserService
            ]);

        function UserService($rootScope, $http, $q, localStorageService, ConfigService, gettextCatalog) {
            var self = this;

            self.token = null;
            self.qrcode = null;
            self.otpSecret = null;
            self.uid = null;
            self.authenticated = false;
            self.uiLanguage = null;
            self.isLoggingOut = false;
            self.permissionGroups = [];
            self.dataLanguage = null;

            var reauthenticate = function () {
                if (localStorageService.get('auth_token') != null) {
                    self.authenticated = true;
                    self.token = localStorageService.get('auth_token');
                    self.uid = localStorageService.get('uid');
                    self.permissionGroups = JSON.parse(localStorageService.get('permission_groups'));
                    self.uiLanguage = localStorageService.get('uiLanguage');
                    self.dataLanguage = localStorageService.get('dataLanguage');

                    updateRoles();

                    return true;
                } else {
                    return false;
                }
            };

            var updateRoles = function (promise) {
                $http.get('api/users-roles').then(
                    function (data) {
                        if (data.status == 200 && data.data && data.data.roles) {
                            self.permissionGroups = [];

                            for (var i = 0; i < data.data.roles.length; ++i) {
                                self.permissionGroups.push(data.data.roles[i].role);
                            }

                            localStorageService.set('permission_groups', JSON.stringify(self.permissionGroups));

                            if (promise) {
                                promise.resolve(true);
                            }
                        } else {
                            self.authenticated = false;
                            self.token = null;

                            if (promise) {
                                promise.reject();
                            }
                        }
                    },
                    function () {
                        self.authenticated = false;
                        self.token = null;

                        if (promise) {
                            promise.reject();
                        }
                    }
                )
            };

            var applyLanguage = function (language) {
                self.dataLanguage = ConfigService.getDataLanguageIndex(language);
                self.uiLanguage = localStorageService.get('uiLanguage');
                if (self.uiLanguage === null) {
                    self.uiLanguage = ConfigService.getLanguage(language).code;
                }
                localStorageService.set('uiLanguage', self.uiLanguage);
                localStorageService.set('dataLanguage', self.dataLanguage);

                if (language === undefined || language === null) {
                    gettextCatalog.setCurrentLanguage('en');
                    $rootScope.uiLanguage = 'gb';
                } else {
                    var uiLanguage = ConfigService.getUiLanguage(self.uiLanguage);
                    gettextCatalog.setCurrentLanguage(uiLanguage.code);
                    $rootScope.uiLanguage = uiLanguage.flag;
                }
            };

            /**
             * Authenticates the user against the backend authentication API
             * @param login The username
             * @param password The password
             * @param otp The one-time assword
             * @param recoveryCode The one-time assword
             * @returns Promise
             */
            var authenticate = function (login, password, otp, recoveryCode, verificationCode) {
                var promise = $q.defer();

                var payload = {
                  login: login,
                  password: password,
                }
                if (otp) {
                  payload["otp"] = otp
                }
                if (recoveryCode) {
                  payload["recoveryCode"] = recoveryCode
                }
                if (verificationCode) {
                  payload["verificationCode"] = verificationCode
                }
                if (self.otpSecret) {
                  payload["otpSecret"] = self.otpSecret
                }

                $http.post('auth', payload).then(
                    function (data) {
                        if (data.status == 200 && data.data && data.data.token) {
                            self.authenticated = true;
                            self.token = data.data.token;
                            self.uid = data.data.uid;
                            localStorageService.set('auth_token', self.token);
                            localStorageService.set('uid', self.uid);
                            localStorageService.set('permission_groups', JSON.stringify([]));
                            applyLanguage(data.data.language);

                            updateRoles(promise);
                        } else {
                            self.authenticated = false;
                            self.token = null;

                            promise.reject();
                        }
                    },

                    function (data) {
                        self.authenticated = false;
                        self.token = null;
                        if (data.data.token == "2FARequired") {
                          promise.reject("2FARequired");
                        }
                        if (data.data.token == "2FAToBeConfigured") {
                          self.otpSecret = data.data.secret;
                          promise.reject("2FAToBeConfigured:"+data.data.qrcode);
                        }

                        promise.reject();
                    }
                );

                return promise.promise;
            };

            // Connexion SSO : jeton déjà émis par le callback du backend
            var authenticateWithToken = function (token, uid) {
                var promise = $q.defer();
                self.token = token;
                self.uid = uid;
                localStorageService.set('auth_token', token);
                localStorageService.set('uid', uid);
                localStorageService.set('permission_groups', JSON.stringify([]));

                $http.get('api/user/profile').then(function (response) {
                    applyLanguage(response.data.language);
                    updateRoles(promise);
                }, function () {
                    promise.reject();
                });

                return promise.promise.then(function () {
                    self.authenticated = true;
                }, function () {
                    self.authenticated = false;
                    self.token = null;
                    self.uid = null;
                    localStorageService.set('auth_token', null);
                    localStorageService.set('uid', null);
                    return $q.reject();
                });
            };

            /**
             * Clears the active authentication and revokes the active authentication token
             * @returns Promise
             */
            var logout = function () {
                var promise = $q.defer();
                var endSessionUrl = null;
                // Jetons Keycloak gardés en base : supprimés d'abord, sans bloquer la déconnexion
                $http.delete('api/sso/session').then(function (response) {
                    endSessionUrl = response.data && response.data.endSessionUrl;
                }).catch(angular.noop).then(function () {
                    return $http.delete('auth');
                }).then(function (data) {
                    localStorageService.set('permission_groups', JSON.stringify([]));
                    localStorageService.set('auth_token', null);
                    localStorageService.set('uid', null);

                    self.token = null;
                    self.authenticated = false;
                    self.permissionGroups = [];
                    self.uid = null;

                    // Connecté par Keycloak : sa session est fermée aussi, puis il renvoie sur la page de connexion
                    if (endSessionUrl) {
                        window.location.href = endSessionUrl;
                    }
                    promise.resolve(data);
                }, function (data) {
                    promise.reject(data);
                });

                return promise.promise;
            };

            /**
             * @returns {null|string} The current active token, or null
             */
            var getToken = function () {
                return self.token;
            };

            /**
             * @returns {null|int} The current user ID, or null
             */
            var getUserId = function () {
                return self.uid;
            }

            /**
             * @returns {boolean} True if authenticated, false otherwise
             */
            var isAuthenticated = function () {
                return self.authenticated;
            };

            /**
             * @param group The group we need to check for permission (superadmin, sysadmin, dbadmin, accadmin, campadmin)
             * @returns {boolean} True if the user has access to elements in the group, false otherwise
             */
            var isAllowed = function (group) {
                return (self.permissionGroups.indexOf(group) >= 0);
            };

            var isLoggingOut = function () {
                return self.isLoggingOut;
            };

            var resetTwoFa = function (userId) {
                return $http.delete('api/admin/users/' + userId + '/2fa');
            };

            var getUiLanguage = function () {
                return ConfigService.getUiLanguage(self.uiLanguage).code;
            };

            var getDataLanguage = function () {
                return ConfigService.getDataLanguageIndex(self.dataLanguage);
            };

            var setUiLanguage = function (lang) {
                self.uiLanguage = ConfigService.getUiLanguage(lang).code;
                localStorageService.set('uiLanguage', self.uiLanguage);
            }

            ////////////////////////////////////

            return {
                reauthenticate: reauthenticate,
                authenticate: authenticate,
                authenticateWithToken: authenticateWithToken,
                logout: logout,
                getToken: getToken,
                getUserId: getUserId,
                getUiLanguage: getUiLanguage,
                getDataLanguage: getDataLanguage,
                setUiLanguage: setUiLanguage,
                isAuthenticated: isAuthenticated,
                isAllowed: isAllowed,
                resetTwoFa: resetTwoFa
            };
        }

    })
();
