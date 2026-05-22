
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/m/BusyDialog",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Filter",
], (Controller, Fragment, JSONModel, MessageToast, MessageBox, BusyDialog, FilterOperator, Filter) => {
    "use strict";

    return Controller.extend("com.mindsprint.codesprint.controller.Main", {

       

        onInit() {

            this.byId("codeAnalysisCard").attachBrowserEvent("click", this.onCodeAnalysisPress.bind(this));
    this.byId("priorityCard").attachBrowserEvent("click", this.onPriorityAssessmentPress.bind(this));
    this.byId("reportsCard").attachBrowserEvent("click", this.onDetailedReportsPress.bind(this));

            var oDialogModel = new sap.ui.model.json.JSONModel({
                devCount: 13,
                dateOfCreation: "",
                targetDate: "",
                selectedPackage: ""
            });
            this.getView().setModel(oDialogModel, "dialogModel");
        


            var oModel = new JSONModel({
                progress: 0,
                status: "Scanning...",
                icon: "sap-icon://play",
                isFinished: false // Control for button enablement
                
            });
            this.getView().setModel(oModel, "demoModel");
            
            // Initialize BusyDialog
            this._oBusyDialog = new BusyDialog({
               // title: "Loading"
                //text: "Fetching the data..."
            });
            
            var that= this;
            that.Configure = new sap.ui.xmlfragment("com.mindsprint.codesprint.fragment.Configure", that);
            that.oView.addDependent(that.Configure);
        },

      onStartScan: function () {
        var that = this;
        this._oBusyDialog.open();
             this.getOwnerComponent().getModel().read("/BatchJobSet", {
                    filters: [
                        new Filter("Iv_Type", FilterOperator.EQ, "Analysis"),
                        new Filter("Iv_Package", FilterOperator.EQ, "Z002")
                    ],
                    success: function (data) {
                        that._oBusyDialog.close();
                        if (data && data.results && data.results.length > 0) {
                            var oResult = data.results[0].Ev_Message;
                            MessageBox.success(oResult);
                        } else {
                            MessageBox.information("No data found");
                        }
                    }.bind(this),
                    error: function (oError) {
                        that._oBusyDialog.close();
                        if (oError.statusCode === "400") {
                            MessageBox.error(JSON.parse(oError.responseText).error.message.value);
                        } else if (oError.statusCode === 500) {
                            MessageBox.error(oError.message + ": StatusCode" + oError.statusCode);
                        } else {
                            MessageBox.error(oError.responseText);
                        }
                    }.bind(this)
                });


        },

        _simulateProgress: function () {
            var oModel = this.getView().getModel("demoModel");
            var that =this;
            // Reset state
            oModel.setProperty("/progress", 0);
            oModel.setProperty("/status", "Scanning...");
            oModel.setProperty("/icon", "sap-icon://play");
            oModel.setProperty("/isFinished", false);

            var interval = setInterval(function () {
                var iCurrent = oModel.getProperty("/progress");
                if (iCurrent >= 100) {
                    clearInterval(interval);
                    // Update to Completed and ENABLE button
                    oModel.setProperty("/status", "Scan Completed");
                    oModel.setProperty("/icon", "sap-icon://accept");
                    oModel.setProperty("/isFinished", true);

                    var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
                    oRouter.navTo("Dashboard");
                } else {
                    oModel.setProperty("/progress", iCurrent + 1);
                }
            }, 30);
        },


        

        showScanHistory: function () {
            var that = this;
            that._oBusyDialog.open();

            that.getOwnerComponent().getModel().read("/CsheadSet", {
                filters: [
                    new Filter("SystId", FilterOperator.EQ, "S4P")
                ],
                urlParameters: {
                    $expand: "TotalappNav,BusprogNav,RemTimNav,PrtyBreakNav,RemstrtgyNav,TotappcntNav"
                },
                success: function (oData) {
                    that._oBusyDialog.close();
                    that._onScanHistorySuccess(oData);
                },
                error: function (oError) {
                    that._oBusyDialog.close();
                    that._onScanHistoryError(oError);
                }
            });
        },

            // ✅ Success Handler
            _onScanHistorySuccess: function (oData) {
                var that = this;

                if (!oData || !oData.results || oData.results.length === 0) {
                    MessageBox.information("No data found");
                    return;
                }

                var oResult = oData.results[0];

                // ✅ Check for backend error message first
                if (oResult.Ev_msg) {
                    MessageBox.warning(oResult.Ev_msg, {
                        title: "Warning",
                        onClose: function () {
                            // This code runs only when user clicks "OK" on the warning dialog
                            that._setDashboardModels(oResult);
                            that._calculateOverallProgress();
                            sap.ui.core.UIComponent.getRouterFor(that).navTo("Dashboard");
                        }
                    });
                    return;   // Important: Stop further execution here
                }

                // ✅ Set all model data first
                that._setDashboardModels(oResult);

                // ✅ Calculate after all data is set
                that._calculateOverallProgress();

                // ✅ Navigate last after everything is ready
                sap.ui.core.UIComponent.getRouterFor(that).navTo("Dashboard");
            },

            // ✅ Set All Models — Separated from success handler
            _setDashboardModels: function (oResult) {
                var that = this;
                var oLocalModel = that.getOwnerComponent().getModel("localModel");

                // Dashboard Data
                oLocalModel.setProperty("/DashboardData",            oResult);

                // Priority Data
                oLocalModel.setProperty("/PriorityData",             that._buildPriorityData(oResult));

                // Remediation Strategy
                oLocalModel.setProperty("/RemstrtgyData",            oResult.RemstrtgyNav.results[0]);

                // Total App Count
                oLocalModel.setProperty("/TotalAppCountData",        that._buildAppCountData(oResult));

                // Business Progress
                oLocalModel.setProperty("/BusinessProgressModel",    that._buildBusinessProgressData(oResult));

                // Total App Model
                oLocalModel.setProperty("/TotalAppModel",            oResult.TotalappNav.results);

                // Remediation Timeline
                oLocalModel.setProperty("/RemediationTimelineModel", oResult.RemTimNav.results[0]);

                // Custom App Data — filtered from TotalAppModel
                var aCustomApps = oResult.TotalappNav.results.filter(function (oItem) {
                    return oItem.Stdcustom === "Custom";
                });
                oLocalModel.setProperty("/CustomAppData", aCustomApps);
            },

            // ✅ Build Priority Data
            _buildPriorityData: function (oResult) {
                var oPrty = oResult.PrtyBreakNav.results[0];
                return [
                    { level: "High Priority",   count: oPrty.HighPriority.trim(),   iconColor: "#E00000" },
                    { level: "Medium Priority", count: oPrty.MediumPriority.trim(), iconColor: "#0854A0" },
                    { level: "Low Priority",    count: oPrty.LowPriority.trim(),    iconColor: "#107E3E" }
                ];
            },

            // ✅ Build App Count Data
            _buildAppCountData: function (oResult) {
                var oAppCount = oResult.TotappcntNav.results[0];
                return [
                    { Name: "Standard Fiori App", Value: parseInt(oAppCount.Standard.trim()) || 0 },
                    { Name: "Custom App",         Value: parseInt(oAppCount.Custom.trim())   || 0 },
                    { Name: "Others",             Value: parseInt(oAppCount.Others.trim())   || 0 }
                ];
            },

            // ✅ Build + Clean Business Progress Data
            _buildBusinessProgressData: function (oResult) {
                return oResult.BusprogNav.results.map(function (oItem) {
                    return {
                        InProgress:        parseInt((oItem.InProgress        || "0").toString().trim(), 10),
                        Pending:           parseInt((oItem.Pending           || "0").toString().trim(), 10),
                        Resolved:          parseInt((oItem.Resolved          || "0").toString().trim(), 10),
                        Total:             parseInt((oItem.Total             || "0").toString().trim(), 10),
                        OverallInProgress: parseInt((oItem.OverallInProgress || "0").toString().trim(), 10),
                        OverallPending:    parseInt((oItem.OverallPending    || "0").toString().trim(), 10),
                        OverallResolved:   parseInt((oItem.OverallResolved   || "0").toString().trim(), 10),
                        AvgProg:           parseFloat((oItem.AvgProg         || "0").toString().trim()) || 0,
                        ProgressRate:      (oItem.ProgressRate               || "").toString().trim(),
                        Module:            (oItem.Module                     || "").toString().trim(),
                        Status:            (oItem.Status                     || "").toString().trim(),
                        SystId:            (oItem.SystId                     || "").toString().trim()
                    };
                });
            },

            // ✅ Error Handler
            _onScanHistoryError: function (oError) {
                var sErrorMessage = "Error loading data";

                if (oError.statusCode === "400") {
                    try {
                        sErrorMessage = JSON.parse(oError.responseText).error.message.value;
                    } catch (e) {
                        sErrorMessage = "Bad request error";
                    }
                } else if (oError.statusCode === "500") {
                    sErrorMessage = oError.message + " (Status: " + oError.statusCode + ")";
                } else {
                    sErrorMessage = oError.responseText || oError.message || "An error occurred";
                }

                MessageBox.error(sErrorMessage);
            },

        _calculateOverallProgress: function () {
            var oLocalModel = this.getOwnerComponent().getModel("localModel");
            var aData = oLocalModel.getProperty("/BusinessProgressModel");

            if (!aData || aData.length === 0) return;

            // ✅ Sum up all individual values
            var iTotalResolved = 0;
            var iTotalInProgress = 0;
            var iTotalPending = 0;
            var iTotalCount = 0;
            var iTotalAvgProg = 0;

            aData.forEach(function (oItem) {
                iTotalResolved   += parseInt(oItem.Resolved)   || 0;
                iTotalInProgress += parseInt(oItem.InProgress) || 0;
                iTotalPending    += parseInt(oItem.Pending)    || 0;
                iTotalCount      += parseInt(oItem.Total)      || 0;
            });

            // ✅ Calculate overall average progress
            // ProgressRate is "50.00 '%'" so parse it as float
            var iTotalProgressRate = 0;
            aData.forEach(function (oItem) {
                var fRate = parseFloat(oItem.ProgressRate) || 0;
                iTotalProgressRate += fRate;
            });
            iTotalAvgProg = parseFloat((iTotalProgressRate / aData.length).toFixed(2));

            // ✅ Update OverallResolved, OverallInProgress, OverallPending, AvgProg in each item
            var aUpdatedData = aData.map(function (oItem) {
                oItem.OverallResolved   = iTotalResolved;
                oItem.OverallInProgress = iTotalInProgress;
                oItem.OverallPending    = iTotalPending;
                oItem.AvgProg           = iTotalAvgProg;
                return oItem;
            });

            // ✅ Set updated data back to model
            oLocalModel.setProperty("/BusinessProgressModel", aUpdatedData);
        },
       
        onScanCompletedPress: function () {
            MessageToast.show("Navigating to analysis results...");
            this.onCloseDialog();
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("Dashboard");

        },

        onCloseDialog: function () {
            this.byId("scanDialog").close();
        },

        onconfigure:function(){
           this.Configure.open(); 
        },
        onCloseappfragment:function(){
             this.Configure.close();
        },


        openStartRemediationDialog: function () {
                var oView = this.getView();
                var that = this;

                // Show busy indicator on the whole page (not a dialog)
                sap.ui.core.BusyIndicator.show(0);

                // Fetch data first, then open dialog
                 Promise.all([
                    that._fetchPackageData(),
                    that._fetchTransportData()
                ]).then(function () {
                    sap.ui.core.BusyIndicator.hide();

                    if (!that._pRemediationDialog) {
                        that._pRemediationDialog = Fragment.load({
                            id: oView.getId(),
                            name: "com.mindsprint.codesprint.fragment.openStartRemediationDialog",
                            controller: that
                        }).then(function (oDialog) {
                            oView.addDependent(oDialog);
                            return oDialog;
                        });
                    }

                    that._pRemediationDialog.then(function (oDialog) {
                        oDialog.open();
                    });

                }).catch(function () {
                    sap.ui.core.BusyIndicator.hide();
                });
        },

        _fetchTransportData: function () {
    var that = this;

    return new Promise(function (resolve, reject) {

        that.getOwnerComponent().getModel().read("/F4TransportReqSet", {
            filters: [
                new Filter("Iv_Flag", FilterOperator.EQ, "T")
            ],
            success: function (data) {
                if (data && data.results && data.results.length > 0) {
                    that.getOwnerComponent().getModel("localModel").setProperty("/TransportData", data.results);
                    resolve(); // ✅ data is ready
                } else {
                    MessageBox.information("No transports found");
                     resolve();
                    //reject(); // ✅ no data
                }
            }.bind(that),
            error: function (oError) {
                var sErrorMessage = "Error loading transports";
                if (oError.statusCode === "400") {
                    try {
                        sErrorMessage = JSON.parse(oError.responseText).error.message.value;
                    } catch (e) {
                        sErrorMessage = "Bad request error";
                    }
                } else if (oError.statusCode === "404") {
                    sErrorMessage = "F4TransportReqSet not found";
                } else {
                    sErrorMessage = oError.message || oError.responseText || "An error occurred";
                }
                MessageBox.error(sErrorMessage);
                reject(); // ✅ error
            }.bind(that)
        });
    });
},




        _fetchPackageData: function () {
    var that = this;

    return new Promise(function (resolve, reject) {

        that.getOwnerComponent().getModel().read("/F4PackagesSet", {
            filters: [
                //new Filter("ProjectName", FilterOperator.EQ, "ZCODE_TEST_1"),
                new Filter("Iv_Flag", FilterOperator.EQ, "P"),
            ],
            success: function (data) {
                if (data && data.results && data.results.length > 0) {
                    that.getOwnerComponent().getModel("localModel").setProperty("/PackageData", data.results);
                    resolve(); // ✅ data is ready → dialog will open
                } 
                //else {
                    //MessageBox.information("No packages found for project ZCODE_TEST_1");
                     resolve();
                    //reject(); // ✅ no data → dialog won't open
                //}
            }.bind(that),
            error: function (oError) {
                var sErrorMessage = "Error loading packages";
                if (oError.statusCode === "400") {
                    try {
                        sErrorMessage = JSON.parse(oError.responseText).error.message.value;
                    } catch (e) {
                        sErrorMessage = "Bad request error";
                    }
                } else if (oError.statusCode === "404") {
                    sErrorMessage = "F4PackagesSet not found";
                } else {
                    sErrorMessage = oError.message || oError.responseText || "An error occurred";
                }
                MessageBox.error(sErrorMessage);
                reject(); // ✅ error → dialog won't open
            }.bind(that)
        });
    });
},



        onPackageSelectionChange: function (oEvent) {
             var oSource = oEvent.getSource();
    var oSelectedItem = oEvent.getParameter("selectedItem");

    if (oSelectedItem) {
        var sSelectedKey = oSelectedItem.getKey();

        // Get the full object from packageModel by matching the selected key
        var aPackages = this.getOwnerComponent().getModel("localModel").getProperty("/PackageData");

        var oSelectedPackage = aPackages.find(function (item) {
            return item.Packages === sSelectedKey;
        });
        
    }
    
    // Clear the input field to remove typed characters after selection
    //oEvent.getSource().setValue("");

    //this.getView().byId("packageComboBox").setValue("");
    // Defer clearing to allow SAPUI5 internal processing to complete first
    setTimeout(function () {
        oSource.setValue("");
    }, 0);
},

        /**
         * Close the Start Remediation Dialog fragment
         */
        onCloseStartRemediationDialog: function () {
            this._pRemediationDialog.then(function (oDialog) {
                oDialog.close();
            });
        },

       
        onScheduleRemediation: function () {
                var oView = this.getView();

                // ✅ Get all field values
                //var sProjectName  = oView.byId("projectNameInput").getValue();
               // var iDevelopers   = oView.byId("devSlider").getValue().toString();
                var sStartDate    = oView.byId("dateOfCreationPicker").getValue(); // yyyy-MM-dd
                var sTargetDate   = oView.byId("targetDatePicker").getValue();     // yyyy-MM-dd
                var sPackage      = oView.byId("packageComboBox").getSelectedKeys();
                var sTransport    = oView.byId("transportComboBox").getSelectedKey();
                // ✅ Validation
              //  if (!sProjectName) {
              //      MessageBox.warning("Please enter a Project Name.");
              //      return;
//}
                if (!sStartDate) {
                    MessageBox.warning("Please select a Date of Creation.");
                    return;
                }
                if (!sTargetDate) {
                    MessageBox.warning("Please select a Target Date.");
                    return;
                }
                if (!sPackage || sPackage.length === 0) {
                    MessageBox.warning("Please select at least one Package.");
                    return;
                }

                 if (!sTransport || sTransport.length === 0) {
                    MessageBox.warning("Please select a Transport Request.");
                    return;
                }
                
                 // ✅ Target date store in a model to be used in Remediation timeline 
                this.getOwnerComponent().getModel("localModel").setProperty("/SelectedTargetDate", sTargetDate);


                // ✅ Format dates from yyyy-MM-dd to yyyyMMdd (API format)
                var sFormattedStartDate  = sStartDate.replace(/-/g, "");   // 20260427
                var sFormattedTargetDate = sTargetDate.replace(/-/g, "");  // 20260529

                // ✅ Build filters
                var aFilters = [
                    new Filter("Iv_Flag",       FilterOperator.EQ, "R"),
                    //new Filter("Iv_Proj",       FilterOperator.EQ, sProjectName),
                    new Filter("Iv_Package_Ip", FilterOperator.EQ, sPackage),
                    //new Filter("Iv_Consultant", FilterOperator.EQ, iDevelopers),
                    new Filter("Iv_Start_Date", FilterOperator.EQ, sFormattedStartDate),
                    new Filter("Iv_Target_Date",FilterOperator.EQ, sFormattedTargetDate),
                    new Filter("Iv_TR",FilterOperator.EQ, sTransport)
                ];

                // ✅ Show busy indicator
                sap.ui.core.BusyIndicator.show(0);

                var that = this;

                // ✅ Call OData API
                this.getOwnerComponent().getModel().read("/BatchJobSet", {
                    filters: aFilters,
                    success: function (oData) {
                        sap.ui.core.BusyIndicator.hide();

                        if (oData && oData.results && oData.results.length > 0) {
                            MessageBox.success(oData.results[0].Ev_Message);


                            // ✅ Close dialog after success
                            that.onCloseStartRemediationDialog();
                        } else {
                            MessageBox.information("No response received from the server.");
                        }
                    },
                    error: function (oError) {
                        sap.ui.core.BusyIndicator.hide();
                        
                        var sErrorMessage = "Error scheduling remediation.";
                        if (oError.statusCode === "400") {
                            try {
                                sErrorMessage = JSON.parse(oError.responseText).error.message.value;
                            } catch (e) {
                                sErrorMessage = "Bad request error.";
                            }
                        } else if (oError.statusCode === "404") {
                            sErrorMessage = "BatchJobSet entity not found.";
                        } else {
                            sErrorMessage = oError.message || oError.responseText || "An error occurred.";
                        }
                        MessageBox.error(sErrorMessage);
                    }
                });
        },

        onDevSliderLiveChange: function (oEvent) {
              var iValue = Math.round(oEvent.getParameter("value"));

    // Update the Text control directly — simple and reliable
    this.byId("devCountText").setText(iValue.toString());

    // Pulse animation
    var oDom = this.byId("devCountText").getDomRef();
    if (oDom) {
        oDom.classList.add("pulse");
        setTimeout(function () { oDom.classList.remove("pulse"); }, 120);
    }
        },

        formatDevBadge: function (iValue) {
            var iDisplay = iValue !== undefined && iValue !== null ? iValue : 0;
            return "<div class='remediationDevBadge'>" + iDisplay + "</div>";
        },

            onCodeAnalysisPress: function () {
            // Navigate or open dialog for Code Analysis
            //MessageToast.show("Code Analysis clicked");
        },

        onPriorityAssessmentPress: function () {
            // Navigate or open dialog for Priority Assessment
            //MessageToast.show("Priority Assessment clicked");
        },

        onDetailedReportsPress: function () {
            // Navigate or open dialog for Detailed Reports
            var that = this;
            that._oBusyDialog.open();

            that.getOwnerComponent().getModel().read("/DetReportSet", {               
                success: function (oData) {
                    that._oBusyDialog.close();
                  
                    if (oData && oData.results && oData.results.length > 0) {
                        that.getOwnerComponent().getModel("localModel").setProperty("/DetailedReportData", oData.results);
                        that.downloadDetailedExcelReport();
                        
                    } else {
                        MessageBox.information("No detailed report data found");
                    }
                    
                },
                error: function (oError) {
                    that._oBusyDialog.close();
                    
                }
            });
        },

        downloadDetailedExcelReport: function () {           
            var aResults = this.getOwnerComponent().getModel("localModel").getProperty("/DetailedReportData");
            if (!aResults || aResults.length === 0) {
                sap.m.MessageToast.show("No data available to download.");
                return;
            }
            // Requires sap.ui.export library
            sap.ui.require(["sap/ui/export/Spreadsheet"], function (Spreadsheet) {
                               
                var aColumns = [
                    { label: "Line Number",       property: "LineNum"     },
                    { label: "Object Name", property: "ObjName"      },
                    { label: "Object Type",     property: "ObjTyp"   },
                    { label: "Package",   property: "Package" },
                    { label: "Priority",     property: "Priority"   },
                    { label: "Title",     property: "Title"   },
                    { label: "Type of Correction",     property: "TypeCorr"   }

                ];

                var oSettings = {
                    workbook: { columns: aColumns },
                    dataSource: aResults,
                    fileName: "DetailReport.xlsx"
                };

                var oSheet = new Spreadsheet(oSettings);
                oSheet.build().finally(function () { oSheet.destroy(); });
            }.bind(this));
        }
    });
});