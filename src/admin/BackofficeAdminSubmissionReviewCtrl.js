(function () {

    angular
        .module('BackofficeApp')
        .controller('BackofficeAdminSubmissionReviewCtrl', [
            '$scope', '$state', '$stateParams', '$sce', 'AdminSubmissionService', BackofficeAdminSubmissionReviewCtrl
        ]);

    /**
     * A report version read in place, its appreciation next to it, and the other versions of the same analysis.
     */
    function BackofficeAdminSubmissionReviewCtrl($scope, $state, $stateParams, $sce, AdminSubmissionService) {
        $scope.submission = null;
        $scope.versions = [];
        $scope.pdfUrl = null;
        $scope.isLoading = true;
        $scope.isNotFound = false;
        var objectUrl = null;

        function revokePdf() {
            if (objectUrl !== null) {
                URL.revokeObjectURL(objectUrl);
                objectUrl = null;
            }
        }

        $scope.showVersion = function (submission) {
            $scope.submission = submission;
            $scope.isLoading = true;
            AdminSubmissionService.getSubmissionFile(submission).then(function (file) {
                revokePdf();
                objectUrl = URL.createObjectURL(new Blob([file.data], {type: 'application/pdf'}));
                $scope.pdfUrl = $sce.trustAsResourceUrl(objectUrl);
            }).finally(function () {
                $scope.isLoading = false;
            });
        };

        $scope.appreciate = function (ev) {
            AdminSubmissionService.showAppreciationDialog($scope.submission, ev);
        };

        $scope.download = function () {
            AdminSubmissionService.downloadSubmission($scope.submission);
        };

        // Back to the campaign of the report, or to the reports outside any campaign
        $scope.back = function () {
            if ($scope.submission && $scope.submission.campaignId) {
                $state.go('main.admin.campaign', {campaignId: $scope.submission.campaignId});
            } else {
                $state.go('main.admin.submissions');
            }
        };

        // The versions of an entity come most recent first: in a campaign those of the same analysis are kept,
        // outside any campaign all those of the entity
        AdminSubmissionService.getSubmissions({clientId: $stateParams.clientId}).then(function (data) {
            var id = parseInt($stateParams.submissionId, 10);
            var submission = data.submissions.find(function (item) {
                return item.id === id;
            });
            if (!submission) {
                $scope.isNotFound = true;
                $scope.isLoading = false;
                return;
            }
            $scope.isOutsideCampaign = submission.campaignId === null;
            $scope.versions = data.submissions.filter(function (item) {
                return $scope.isOutsideCampaign
                    ? item.campaignId === null
                    : item.anrId === submission.anrId && item.campaignId === submission.campaignId;
            });
            $scope.showVersion(submission);
        }, function () {
            $scope.isLoading = false;
        });

        $scope.$on('$destroy', revokePdf);
    }

})();
