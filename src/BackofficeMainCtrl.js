(function(){

    angular
        .module('BackofficeApp')
        .controller('BackofficeMainCtrl', [
            '$scope', '$rootScope', '$state', '$mdSidenav', '$mdMedia', 'gettextCatalog', 'UserService',
            'UserProfileService', 'localStorageService', '$transitions', 'AdminCampaignService', BackofficeMainCtrl
        ])
        .directive('focusMe', function($timeout) {
          return {
            link: function(scope, element, attrs) {
              scope.$watch(attrs.focusMe, function(value) {
                if(value === true) {
                  element[0].focus();
                  scope[attrs.focusMe] = false;
                }
              });
            }
          };
        });

    /**
     * Main Controller for the Backoffice module
     */
    function BackofficeMainCtrl($scope, $rootScope, $state, $mdSidenav, $mdMedia, gettextCatalog, UserService,
                                UserProfileService, localStorageService, $transitions, AdminCampaignService) {
        if (!UserService.isAuthenticated() && !UserService.reauthenticate()) {
            setTimeout(function() {
                $state.transitionTo('login');
            }, 1);

            return;
        }

        $scope.connectedUser = null;
        UserProfileService.getProfile().then(function (profile) {
            $scope.connectedUser = profile;
        });

        $scope.changeLanguage = function (lang_id) {
          UserService.setUiLanguage(lang_id);
          $rootScope.$broadcast('languageChanged');
          var uiLanguage = $rootScope.uiLanguages[lang_id] || {code: 'en', flag: 'gb'};
          gettextCatalog.setCurrentLanguage(uiLanguage.code);
          $rootScope.uiLanguage = uiLanguage.flag;
          $scope.updatePaginationLabels();
        }

        $rootScope.isAllowed = UserService.isAllowed;

        $scope.sidenavIsOpen = $mdMedia('gt-md');
        $scope.isLoggingOut = false;

        // Translations helper
        $scope.setLang = function (lang) {
            gettextCatalog.setCurrentLanguage(lang);
        };

        // Toolbar helpers
        $scope.openToolbarMenu = function($mdOpenMenu, ev) {
            $mdOpenMenu(ev);
        };

        $scope.logout = function () {
            $scope.isLoggingOut = true;

            UserService.logout().then(
                function () {
                    $scope.isLoggingOut = false;
                    $state.transitionTo('login');
                },

                function () {
                    // TODO
                    $scope.isLoggingOut = false;
                    console.log("Error while logging out!");
                }
            )
        };

        // Sidenav helpers
        $scope.closeLeftSidenav = function () {
            $scope.sidenavIsOpen = false;
            $mdSidenav('left').close();
        };
        $scope.openLeftSidenav = function () {
            if ($mdMedia('gt-md')) {
                $scope.sidenavIsOpen = true;
            }
            $mdSidenav('left').open();
        };

        // Foldable menu groups: the folded ones are remembered in the browser
        var menuGroupStates = {
            campaigns: ['main.admin.campaigns', 'main.admin.campaign', 'main.admin.submissions', 'main.admin.submission'],
            kb: ['main.kb_mgmt']
        };
        var foldedMenuGroups = localStorageService.get('folded_menu_groups') || {};

        $scope.isMenuGroupCurrent = function (group) {
            return menuGroupStates[group].some(function (state) {
                return $state.includes(state);
            });
        };
        $scope.isMenuGroupOpen = function (group) {
            return !foldedMenuGroups[group];
        };
        $scope.toggleMenuGroup = function (group) {
            foldedMenuGroups[group] = !foldedMenuGroups[group];
            localStorageService.set('folded_menu_groups', foldedMenuGroups);
        };

        // Opening a page unfolds its group, so the page stays visible in the menu
        function unfoldCurrentMenuGroup() {
            Object.keys(menuGroupStates).forEach(function (group) {
                if (foldedMenuGroups[group] && $scope.isMenuGroupCurrent(group)) {
                    $scope.toggleMenuGroup(group);
                }
            });
        }
        unfoldCurrentMenuGroup();
        $scope.$on('$destroy', $transitions.onSuccess({}, unfoldCurrentMenuGroup));

        // Badges of the reports waiting for an appreciation: the e-mail can be missed, the menu cannot.
        // Reports arrive at any time, so every page change reads them again
        $scope.pendingAppreciations = AdminCampaignService.pendingAppreciations;
        function updatePendingAppreciations() {
            if ($rootScope.isAllowed('campadmin')) {
                AdminCampaignService.getStatisticsOverview();
            }
        }
        updatePendingAppreciations();
        $scope.$on('$destroy', $transitions.onSuccess({}, updatePendingAppreciations));
    }

})();
