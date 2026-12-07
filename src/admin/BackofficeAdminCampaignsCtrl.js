(function () {

    angular
        .module('BackofficeApp')
        .controller('BackofficeAdminCampaignsCtrl', [
            '$scope', 'toastr', 'gettextCatalog', 'AdminCampaignService', 'TableHelperService',
            BackofficeAdminCampaignsCtrl
        ]);

    function BackofficeAdminCampaignsCtrl($scope, toastr, gettextCatalog, AdminCampaignService, TableHelperService) {
        TableHelperService.resetBookmarks();

        $scope.campaigns = TableHelperService.build('-createdAt', 20, 1, '');
        $scope.campaigns.query.status = 'all';
        $scope.selectedClientIds = [];

        AdminCampaignService.getSelectableClients({limit: 100}).then(function (data) {
            $scope.clients = data.clients;
        });

        $scope.updateCampaigns = function () {
            $scope.campaigns.promise = AdminCampaignService.getCampaigns($scope.campaigns.query);
            $scope.campaigns.promise.then(function (data) {
                $scope.campaigns.items = data;
            });
            AdminCampaignService.getStatisticsOverview().then(function (overview) {
                $scope.overview = overview;
            });
        };
        $scope.pendingAppreciations = AdminCampaignService.pendingAppreciations;

        $scope.entityNames = function (campaign) {
            return campaign.participants.map(function (participant) {
                return participant.client.name;
            }).join(', ');
        };

        $scope.removeCampaignsFilter = function () {
            TableHelperService.removeFilter($scope.campaigns);
            $scope.campaigns.query.status = 'all';
            $scope.campaigns.query.clientIds = '';
            $scope.selectedClientIds = [];
        };

        $scope.$watch('campaigns.query.status', function (newValue, oldValue) {
            if (newValue !== oldValue) {
                $scope.campaigns.query.page = 1;
                $scope.updateCampaigns();
            }
        });

        // Campagnes où au moins une des entités cochées est invitée
        $scope.$watchCollection('selectedClientIds', function (newValue, oldValue) {
            if (newValue !== oldValue) {
                $scope.campaigns.query.clientIds = newValue.join(',');
                $scope.campaigns.query.page = 1;
                $scope.updateCampaigns();
            }
        });

        $scope.createNewCampaign = function (ev, campaign) {
            AdminCampaignService.showCampaignDialog(ev, campaign).then(function (form) {
                AdminCampaignService.createCampaign(AdminCampaignService.toCampaignParams(form),
                    function () {
                        $scope.updateCampaigns();
                        toastr.success(gettextCatalog.getString('The campaign has been created successfully.'),
                            gettextCatalog.getString('Creation successful'));
                    },
                    function () {
                        $scope.createNewCampaign(ev, form);
                    }
                );
            }, $scope.handleRejectionDialog);
        };

        TableHelperService.watchSearch($scope, 'campaigns.query.filter', $scope.campaigns.query, $scope.updateCampaigns);
    }

})();
