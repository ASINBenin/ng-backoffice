(function () {

    angular
        .module('BackofficeApp')
        .controller('BackofficeAdminSubmissionsCtrl', ['$scope', 'AdminSubmissionService', BackofficeAdminSubmissionsCtrl]);

    /**
     * Reports submitted by the entities outside any campaign, one row per entity: its versions are read in the
     * report page. The reports of a campaign are in its detail page.
     */
    function BackofficeAdminSubmissionsCtrl($scope, AdminSubmissionService) {
        $scope.search = '';
        $scope.entities = [];
        $scope.isLoading = true;

        $scope.matchesSearch = function (entity) {
            var search = $scope.search.toLowerCase();

            return [entity.clientName].concat(entity.analyses).some(function (value) {
                return (value || '').toLowerCase().indexOf(search) !== -1;
            });
        };

        /**
         * The versions come most recent first: the first one of an entity is its latest, the first one of an
         * analysis tells whether that analysis waits for an appreciation.
         */
        function groupByEntity(submissions) {
            var entities = [];
            submissions.forEach(function (submission) {
                var entity = entities.find(function (item) {
                    return item.clientId === submission.clientId;
                });
                if (!entity) {
                    entity = {
                        clientId: submission.clientId,
                        clientName: submission.clientName,
                        latest: submission,
                        analyses: [],
                        anrIds: [],
                        versionsCount: 0,
                        toAppreciateCount: 0,
                        hasUnopened: false
                    };
                    entities.push(entity);
                }
                entity.versionsCount++;
                entity.hasUnopened = entity.hasUnopened || !submission.isOpened;
                if (entity.anrIds.indexOf(submission.anrId) === -1) {
                    entity.anrIds.push(submission.anrId);
                    entity.analyses.push(submission.analysisLabel);
                    entity.toAppreciateCount += submission.appreciation ? 0 : 1;
                }
            });

            return entities;
        }

        AdminSubmissionService.getSubmissions({}).then(function (data) {
            $scope.entities = groupByEntity(data.submissions.filter(function (submission) {
                return submission.campaignId === null;
            }));
        }).finally(function () {
            $scope.isLoading = false;
        });
    }

})();
