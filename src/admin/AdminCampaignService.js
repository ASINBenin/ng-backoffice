(function () {

    angular
        .module('BackofficeApp')
        .factory('AdminCampaignService', [ '$resource', '$mdDialog', '$mdMedia', '$rootScope', 'gettextCatalog', AdminCampaignService ]);

    function AdminCampaignService($resource, $mdDialog, $mdMedia, $rootScope, gettextCatalog) {
        var self = this;

        self.CampaignResource = $resource('api/campaigns/:campaignId', { campaignId: '@id' },
            {
                'update': {
                    method: 'PUT'
                },
                'query': {
                    isArray: false
                }
            });
        self.CampaignStatusResource = $resource('api/campaigns/:campaignId/:action');
        self.CampaignClientResource = $resource('api/campaign-clients', {}, { 'query': { isArray: false } });
        self.CampaignModelResource = $resource('api/campaign-models', {}, { 'query': { isArray: false } });

        var getCampaigns = function (params) {
            return self.CampaignResource.query(params).$promise;
        };

        var getCampaign = function (id) {
            return self.CampaignResource.query({campaignId: id}).$promise;
        };

        var createCampaign = function (params, success, error) {
            new self.CampaignResource(params).$save(success, error);
        };

        var updateCampaign = function (params, success, error) {
            self.CampaignResource.update(params, success, error);
        };

        // Runs the action once confirmed; resolves when it is done
        function confirmThen(ev, title, text, okLabel, action) {
            var confirm = $mdDialog.confirm()
                .title(title)
                .textContent(text)
                .targetEvent(ev)
                .ok(okLabel)
                .cancel(gettextCatalog.getString('Cancel'));

            return $mdDialog.show(confirm).then(action);
        }

        var confirmPublishCampaign = function (ev, campaign) {
            return confirmThen(ev,
                gettextCatalog.getString('Publish the campaign "{{label}}"?', {label: campaign.label}),
                gettextCatalog.getString('The campaign opens in the invited entities at its start. Afterwards, only the label, the description, the end (postponed) and the signature (removed) can be changed, and the scales of its model are frozen. This operation is irreversible.'),
                gettextCatalog.getString('Publish'),
                function () {
                    return self.CampaignStatusResource.save({campaignId: campaign.id, action: 'publish'}, {}).$promise;
                }
            );
        };

        var confirmCloseCampaign = function (ev, campaign) {
            return confirmThen(ev,
                gettextCatalog.getString('Close the campaign "{{label}}"?', {label: campaign.label}),
                gettextCatalog.getString('The entities will no longer be able to send reports. This operation is irreversible.'),
                gettextCatalog.getString('Close campaign'),
                function () {
                    return self.CampaignStatusResource.save({campaignId: campaign.id, action: 'close'}, {}).$promise;
                }
            );
        };

        var confirmDeleteCampaign = function (ev, campaign) {
            return confirmThen(ev,
                gettextCatalog.getString('Delete the campaign "{{label}}"?', {label: campaign.label}),
                gettextCatalog.getString('This operation is irreversible.'),
                gettextCatalog.getString('Delete'),
                function () {
                    return self.CampaignResource.delete({campaignId: campaign.id}).$promise;
                }
            );
        };

        self.StatisticsResource = $resource('api/campaign-statistics/:campaignId', {}, {
            'query': {isArray: false}
        });

        // Reports whose latest version waits for an appreciation, shown as badges in the menu;
        // every overview loading updates them
        var pendingAppreciations = {inCampaigns: 0, outsideCampaigns: 0, total: 0};

        var getStatisticsOverview = function () {
            return self.StatisticsResource.query().$promise.then(function (overview) {
                pendingAppreciations.inCampaigns = overview.pendingAppreciations.inCampaigns;
                pendingAppreciations.outsideCampaigns = overview.pendingAppreciations.outsideCampaigns;
                pendingAppreciations.total = pendingAppreciations.inCampaigns + pendingAppreciations.outsideCampaigns;

                return overview;
            });
        };

        var getCampaignStatistics = function (id) {
            return self.StatisticsResource.query({campaignId: id}).$promise;
        };

        var addCampaignParticipants = function (id, clientIds, success, error) {
            self.CampaignStatusResource.save({campaignId: id, action: 'participants'}, {clientIds: clientIds},
                success, error);
        };

        // Signed link that opens the analysis of the entity in its MONARC, to follow at once
        var getOpeningUrl = function (campaignId, clientId) {
            return self.CampaignStatusResource.save({campaignId: campaignId, action: 'open'}, {clientId: clientId})
                .$promise.then(function (data) {
                    return data.url;
                });
        };

        var getSelectableClients = function (params) {
            return self.CampaignClientResource.query(params).$promise;
        };

        var getSelectableModels = function (params) {
            return self.CampaignModelResource.query(params).$promise;
        };

        /**
         * Dialog to create a campaign, or to edit one when its form is given (see toCampaignForm).
         */
        var showCampaignDialog = function (ev, campaign) {
            return $mdDialog.show({
                controller: ['$scope', '$mdDialog', 'campaign', CampaignDialogCtrl],
                templateUrl: 'views/dialogs/create.campaigns.admin.html',
                targetEvent: ev,
                scope: $rootScope.$dialogScope.$new(),
                preserveScope: false,
                clickOutsideToClose: false,
                fullscreen: $mdMedia('sm') || $mdMedia('xs'),
                locals: {
                    'campaign': campaign
                }
            });
        };

        function CampaignDialogCtrl($scope, $mdDialog, campaign) {
            $scope.campaign = campaign || {
                label: '',
                description: '',
                model: null,
                startDate: null,
                endDate: null,
                isSignatureRequired: false,
                clients: []
            };

            // Once published, the entities work on the campaign: the model, the start and the entities are fixed,
            // the end can only be postponed and the signature only removed (same rules as the API)
            var initial = angular.copy($scope.campaign);
            $scope.isPublished = initial.status === 'published';
            // A campaign cannot start in the past
            var today = new Date();
            today.setHours(0, 0, 0, 0);
            $scope.minStartDate = function () {
                return $scope.isPublished ? null : today;
            };
            $scope.minEndDate = function () {
                if ($scope.isPublished) {
                    return initial.endDate;
                }

                return $scope.campaign.startDate > today ? $scope.campaign.startDate : today;
            };
            $scope.canRequireSignature = !$scope.isPublished || initial.isSignatureRequired;

            $scope.searchModels = function (text) {
                return getSelectableModels({filter: text}).then(function (data) {
                    return data.models;
                });
            };

            $scope.searchClients = function (text) {
                var selectedIds = $scope.campaign.clients.map(function (client) {
                    return client.id;
                });

                return getSelectableClients({filter: text}).then(function (data) {
                    return data.clients.filter(function (client) {
                        return selectedIds.indexOf(client.id) === -1;
                    });
                });
            };

            $scope.cancel = function () {
                $mdDialog.cancel();
            };

            $scope.create = function () {
                $mdDialog.hide($scope.campaign);
            };
        }

        // Campaign from the API -> form of the dialog
        function toCampaignForm(data) {
            return {
                id: data.id,
                status: data.status,
                label: data.label,
                description: data.description,
                model: data.model,
                startDate: toDate(data.startDate),
                endDate: toDate(data.endDate),
                isSignatureRequired: data.isSignatureRequired,
                previousCampaign: data.previousCampaign,
                restartFromPrevious: data.previousCampaign !== null,
                clients: data.participants.map(function (participant) {
                    return participant.client;
                })
            };
        }

        // Copy of a campaign as a new draft: new dates to choose
        function toDuplicateForm(data) {
            var form = toCampaignForm(data);
            delete form.id;
            delete form.status;
            form.label = gettextCatalog.getString('{{label}} (copy)', {label: data.label});
            form.startDate = null;
            form.endDate = null;
            // The entities restart from their analysis of this campaign, unless unticked
            form.previousCampaign = {id: data.id, label: data.label};
            form.restartFromPrevious = true;

            return form;
        }

        // Form of the dialog -> parameters of the API
        function toCampaignParams(form) {
            return {
                id: form.id,
                label: form.label,
                description: form.description,
                modelId: form.model.id,
                previousCampaignId: form.restartFromPrevious && form.previousCampaign ? form.previousCampaign.id : null,
                startDate: toDateString(form.startDate),
                endDate: toDateString(form.endDate),
                isSignatureRequired: form.isSignatureRequired,
                clientIds: form.clients.map(function (client) {
                    return client.id;
                })
            };
        }

        // The API exchanges dates as YYYY-MM-DD, the date pickers as local dates
        function toDate(value) {
            var parts = value.split('-');

            return new Date(parts[0], parts[1] - 1, parts[2]);
        }

        function toDateString(date) {
            return date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2);
        }

        return {
            getCampaigns: getCampaigns,
            getCampaign: getCampaign,
            createCampaign: createCampaign,
            updateCampaign: updateCampaign,
            confirmPublishCampaign: confirmPublishCampaign,
            confirmCloseCampaign: confirmCloseCampaign,
            confirmDeleteCampaign: confirmDeleteCampaign,
            addCampaignParticipants: addCampaignParticipants,
            getStatisticsOverview: getStatisticsOverview,
            pendingAppreciations: pendingAppreciations,
            getCampaignStatistics: getCampaignStatistics,
            getSelectableClients: getSelectableClients,
            getOpeningUrl: getOpeningUrl,
            getSelectableModels: getSelectableModels,
            showCampaignDialog: showCampaignDialog,
            toCampaignForm: toCampaignForm,
            toDuplicateForm: toDuplicateForm,
            toCampaignParams: toCampaignParams,
            toDate: toDate,
            toDateString: toDateString
        };
    }

})
();
