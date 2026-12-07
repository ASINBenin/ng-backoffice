(function () {

    angular
        .module('BackofficeApp')
        .controller('BackofficeAdminCampaignDetailCtrl', [
            '$scope', '$state', '$stateParams', '$window', '$mdDialog', 'toastr', 'gettextCatalog',
            'AdminCampaignService', 'AdminSubmissionService', BackofficeAdminCampaignDetailCtrl
        ]);

    /**
     * One campaign: its information, the progress of each invited entity, and the reports they sent.
     */
    function BackofficeAdminCampaignDetailCtrl($scope, $state, $stateParams, $window, $mdDialog, toastr,
                                               gettextCatalog, AdminCampaignService, AdminSubmissionService) {
        $scope.campaign = null;
        $scope.submissions = [];
        $scope.entities = [];
        $scope.search = '';
        $scope.isLoading = true;

        /**
         * One row per invited entity: its progress and, from its latest version, its report and appreciation.
         * The submissions come most recent first.
         */
        // The campaign opens in every entity at its start; without a report past its end, the entity is late
        function getProgress(hasReport) {
            var today = AdminCampaignService.toDateString(new Date());
            if (hasReport) {
                return 'reported';
            }
            if (today < $scope.campaign.startDate) {
                return 'upcoming';
            }

            return today > $scope.campaign.endDate ? 'late' : 'inProgress';
        }

        function updateEntities() {
            $scope.entities = $scope.campaign.participants.map(function (participant) {
                var submissions = $scope.submissions.filter(function (submission) {
                    return submission.clientId === participant.client.id;
                });

                return {
                    clientId: participant.client.id,
                    name: participant.client.name,
                    progress: getProgress(submissions.length > 0),
                    // Its analysis exists: a campaign admin can open it in the MONARC of the entity
                    isParticipating: participant.status === 'participating',
                    // Reported by the MONARC of the entity: counts and dates only
                    analysis: participant.progress,
                    reportsCount: submissions.length,
                    lastSubmission: submissions.length > 0 ? submissions[0] : null
                };
            });
        }

        $scope.matchesSearch = function (submission) {
            var search = $scope.search.toLowerCase();

            return [submission.clientName, submission.analysisLabel, submission.submittedBy].some(function (value) {
                return (value || '').toLowerCase().indexOf(search) !== -1;
            });
        };

        $scope.formatSize = AdminSubmissionService.formatSize;

        /**
         * Edits the campaign in the creation dialog; after a refusal the dialog opens again with the input.
         */
        $scope.editCampaign = function (ev, form) {
            AdminCampaignService.showCampaignDialog(ev, form || AdminCampaignService.toCampaignForm($scope.campaign))
                .then(function (editedForm) {
                    AdminCampaignService.updateCampaign(AdminCampaignService.toCampaignParams(editedForm),
                        function () {
                            toastr.success(gettextCatalog.getString('The campaign has been edited successfully.'),
                                gettextCatalog.getString('Edition successful'));
                            loadCampaign();
                        },
                        function () {
                            $scope.editCampaign(ev, editedForm);
                        }
                    );
                }, $scope.handleRejectionDialog);
        };

        /**
         * Creates a draft from this campaign, for example the campaign of the next year; it opens once created.
         */
        $scope.duplicateCampaign = function (ev, form) {
            form = form || AdminCampaignService.toDuplicateForm($scope.campaign);
            AdminCampaignService.showCampaignDialog(ev, form).then(function (createdForm) {
                AdminCampaignService.createCampaign(AdminCampaignService.toCampaignParams(createdForm),
                    function (created) {
                        toastr.success(gettextCatalog.getString('The campaign has been created successfully.'),
                            gettextCatalog.getString('Creation successful'));
                        $state.go('main.admin.campaign', {campaignId: created.id});
                    },
                    function () {
                        $scope.duplicateCampaign(ev, createdForm);
                    }
                );
            }, $scope.handleRejectionDialog);
        };

        $scope.publishCampaign = function (ev) {
            AdminCampaignService.confirmPublishCampaign(ev, $scope.campaign).then(function () {
                toastr.success(gettextCatalog.getString('The campaign has been published.'));
                loadCampaign();
            }, function () {
            });
        };

        $scope.closeCampaign = function (ev) {
            AdminCampaignService.confirmCloseCampaign(ev, $scope.campaign).then(function () {
                toastr.success(gettextCatalog.getString('The campaign has been closed.'));
                loadCampaign();
            }, function () {
            });
        };

        $scope.deleteCampaign = function (ev) {
            AdminCampaignService.confirmDeleteCampaign(ev, $scope.campaign).then(function () {
                toastr.success(gettextCatalog.getString('The campaign has been deleted.'));
                $state.go('main.admin.campaigns');
            }, function () {
            });
        };

        /**
         * Invites entities to the published campaign: they get the same dates as the others.
         */
        $scope.inviteEntities = function (ev, clients) {
            var invitedIds = $scope.campaign.participants.map(function (participant) {
                return participant.client.id;
            });
            $mdDialog.show({
                controller: ['$scope', '$mdDialog', 'clients', InviteEntitiesDialogCtrl],
                templateUrl: 'views/dialogs/invite.campaign.entities.admin.html',
                targetEvent: ev,
                clickOutsideToClose: false,
                locals: {clients: clients || []}
            }).then(function (selected) {
                var clientIds = selected.map(function (client) {
                    return client.id;
                });
                AdminCampaignService.addCampaignParticipants($scope.campaign.id, clientIds,
                    function () {
                        toastr.success(gettextCatalog.getString('The entities have been invited.'));
                        loadCampaign();
                    },
                    function () {
                        $scope.inviteEntities(ev, selected);
                    }
                );
            });

            function InviteEntitiesDialogCtrl($scope, $mdDialog, clients) {
                $scope.clients = clients;
                $scope.searchClients = function (text) {
                    var excludedIds = invitedIds.concat($scope.clients.map(function (client) {
                        return client.id;
                    }));

                    return AdminCampaignService.getSelectableClients({filter: text}).then(function (data) {
                        return data.clients.filter(function (client) {
                            return excludedIds.indexOf(client.id) === -1;
                        });
                    });
                };
                $scope.cancel = function () {
                    $mdDialog.cancel();
                };
                $scope.invite = function () {
                    $mdDialog.hide($scope.clients);
                };
            }
        };

        // The tab is opened on the click, before the call: a tab opened afterwards would be blocked
        $scope.openAnalysis = function (entity) {
            var tab = $window.open('', '_blank');
            AdminCampaignService.getOpeningUrl($scope.campaign.id, entity.clientId).then(function (url) {
                tab.opener = null;
                tab.location.href = url;
            }, function () {
                tab.close();
            });
        };

        var COLORS = {grey: '#9e9e9e', orange: '#fb8c00', red: '#e53935', blue: '#1e88e5', lightGreen: '#9ccc65', green: '#43a047'};
        var TEXT_COLOR = 'rgba(0, 0, 0, 0.6)';

        $scope.percent = function (count, total) {
            return total > 0 ? Math.round(count * 100 / total) : 0;
        };

        // Share of the entities that sent a report, written in the middle of the ring
        function centerTextPlugin(value, label) {
            return {
                id: 'centerText',
                afterDraw: function (chart) {
                    var area = chart.chartArea;
                    var x = (area.left + area.right) / 2;
                    var y = (area.top + area.bottom) / 2;
                    var ctx = chart.ctx;
                    ctx.save();
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.87)';
                    ctx.font = '500 26px Montserrat, sans-serif';
                    ctx.fillText(value, x, y + 4);
                    ctx.fillStyle = TEXT_COLOR;
                    ctx.font = '12px Montserrat, sans-serif';
                    ctx.fillText(label, x, y + 22);
                    ctx.restore();
                }
            };
        }

        $scope.chartSettings = {unit: 'count', progressType: 'doughnut', appreciationsType: 'horizontal'};

        function isPercent() {
            return $scope.chartSettings.unit === 'percent';
        }

        function toValues(counts, total) {
            return isPercent()
                ? counts.map(function (count) { return total > 0 ? Math.round(count * 1000 / total) / 10 : 0; })
                : counts;
        }

        function formatValue(value) {
            return isPercent() ? value + ' %' : value;
        }

        // Value written at the end of each bar
        var barValuesPlugin = {
            id: 'barValues',
            afterDatasetsDraw: function (chart) {
                var isHorizontal = chart.options.indexAxis === 'y';
                var ctx = chart.ctx;
                var dataset = chart.data.datasets[0];
                ctx.save();
                ctx.fillStyle = TEXT_COLOR;
                ctx.font = '500 12px Montserrat, sans-serif';
                ctx.textAlign = isHorizontal ? 'left' : 'center';
                ctx.textBaseline = isHorizontal ? 'middle' : 'bottom';
                chart.getDatasetMeta(0).data.forEach(function (bar, index) {
                    var text = formatValue(dataset.data[index]);
                    if (isHorizontal) {
                        ctx.fillText(text, bar.x + 6, bar.y);
                    } else {
                        ctx.fillText(text, bar.x, bar.y - 4);
                    }
                });
                ctx.restore();
            }
        };

        /**
         * One count per category, drawn as a ring or as bars depending on the chosen chart type.
         */
        function categoryChart(chartType, labels, counts, colors, total) {
            var values = toValues(counts, total);
            if (chartType === 'doughnut') {
                return {
                    type: 'doughnut',
                    data: {
                        labels: labels.map(function (label, index) {
                            return label + ' (' + formatValue(values[index]) + ')';
                        }),
                        datasets: [{data: values, backgroundColor: colors, borderWidth: 2}]
                    },
                    options: {
                        maintainAspectRatio: false,
                        cutout: '70%',
                        plugins: {
                            legend: {position: 'bottom', labels: {boxWidth: 12, color: TEXT_COLOR}},
                            tooltip: {callbacks: {label: function (item) { return item.label; }}}
                        }
                    },
                    plugins: []
                };
            }
            var isHorizontal = chartType === 'horizontal';
            var valueAxis = {
                beginAtZero: true,
                max: isPercent() ? 100 : undefined,
                ticks: {precision: 0, color: TEXT_COLOR, callback: formatValue},
                grid: {display: false}
            };
            var categoryAxis = {ticks: {color: TEXT_COLOR}, grid: {display: false}};

            return {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{data: values, backgroundColor: colors, borderRadius: 4, maxBarThickness: isHorizontal ? 18 : 36}]
                },
                options: {
                    indexAxis: isHorizontal ? 'y' : 'x',
                    maintainAspectRatio: false,
                    layout: {padding: isHorizontal ? {right: 40} : {top: 20}},
                    plugins: {
                        legend: {display: false},
                        tooltip: {callbacks: {label: function (item) { return formatValue(item.raw); }}}
                    },
                    scales: isHorizontal ? {x: valueAxis, y: categoryAxis} : {x: categoryAxis, y: valueAxis}
                },
                plugins: [barValuesPlugin]
            };
        }

        /**
         * Charts of the Statistics tab, from the API figures and the display settings.
         */
        $scope.updateCharts = function () {
            var stats = $scope.stats;
            var progress = stats.progress;
            var appreciations = stats.appreciations;
            var appreciationCounts = [appreciations.insufficient, appreciations.to_improve, appreciations.satisfactory,
                appreciations.very_satisfactory, appreciations.none];
            var progressChart = categoryChart(
                $scope.chartSettings.progressType,
                [
                    gettextCatalog.getString('Upcoming'),
                    gettextCatalog.getString('Analysis in progress'),
                    gettextCatalog.getString('Late'),
                    gettextCatalog.getString('Report sent')
                ],
                [progress.upcoming, progress.inProgress, progress.late, progress.reported],
                [COLORS.grey, COLORS.blue, COLORS.orange, COLORS.green],
                stats.entitiesCount
            );
            if (progressChart.type === 'doughnut') {
                progressChart.plugins.push(centerTextPlugin(
                    $scope.percent(progress.reported, stats.entitiesCount) + ' %',
                    gettextCatalog.getString('Report sent')
                ));
            }
            $scope.charts = {
                progress: progressChart,
                appreciations: categoryChart(
                    $scope.chartSettings.appreciationsType,
                    [
                        gettextCatalog.getString('Insufficient'),
                        gettextCatalog.getString('To improve'),
                        gettextCatalog.getString('Satisfactory'),
                        gettextCatalog.getString('Very satisfactory'),
                        gettextCatalog.getString('Not appreciated')
                    ],
                    appreciationCounts,
                    [COLORS.red, COLORS.orange, COLORS.lightGreen, COLORS.green, COLORS.grey],
                    appreciationCounts.reduce(function (sum, count) { return sum + count; }, 0)
                ),
                timeline: {
                    type: 'line',
                    data: {
                        labels: stats.timeline.map(function (day) {
                            return day.date.slice(8, 10) + '/' + day.date.slice(5, 7);
                        }),
                        datasets: [{
                            label: gettextCatalog.getString('Entities started'),
                            data: toValues(stats.timeline.map(function (day) { return day.started; }), stats.entitiesCount),
                            borderColor: COLORS.blue,
                            backgroundColor: 'rgba(30, 136, 229, 0.12)',
                            fill: true,
                            stepped: true,
                            pointRadius: 0
                        }, {
                            label: gettextCatalog.getString('Entities with a report'),
                            data: toValues(stats.timeline.map(function (day) { return day.reported; }), stats.entitiesCount),
                            borderColor: COLORS.green,
                            backgroundColor: 'rgba(67, 160, 71, 0.18)',
                            fill: true,
                            stepped: true,
                            pointRadius: 0
                        }]
                    },
                    options: {
                        maintainAspectRatio: false,
                        interaction: {mode: 'index', intersect: false},
                        plugins: {
                            legend: {position: 'bottom', labels: {boxWidth: 12, color: TEXT_COLOR}},
                            tooltip: {callbacks: {label: function (item) {
                                return item.dataset.label + ' : ' + formatValue(item.raw);
                            }}}
                        },
                        scales: {
                            x: {ticks: {maxTicksLimit: 8, color: TEXT_COLOR}, grid: {display: false}},
                            y: {
                                beginAtZero: true,
                                max: isPercent() ? 100 : undefined,
                                suggestedMax: stats.entitiesCount,
                                ticks: {precision: 0, color: TEXT_COLOR, callback: formatValue}
                            }
                        }
                    }
                }
            };
        };

        function loadStatistics() {
            AdminCampaignService.getCampaignStatistics($stateParams.campaignId).then(function (stats) {
                $scope.stats = stats;
                $scope.updateCharts();
            });
        }

        function loadCampaign() {
            loadStatistics();
            $scope.isLoading = true;
            AdminCampaignService.getCampaign($stateParams.campaignId).then(function (campaign) {
                $scope.campaign = campaign;

                return AdminSubmissionService.getSubmissions({campaignId: campaign.id});
            }).then(function (data) {
                $scope.submissions = data.submissions;
                updateEntities();
            }).finally(function () {
                $scope.isLoading = false;
            });
        }

        loadCampaign();
    }

})();
