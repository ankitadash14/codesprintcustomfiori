sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/m/BusyDialog",
    "sap/m/MessageBox",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Filter",
    "sap/ui/core/Fragment",
    "sap/m/SelectDialog",
    "sap/m/StandardListItem"
    
], (Controller, History, BusyDialog, MessageBox, JSONModel, MessageToast, FilterOperator, Filter, Fragment, SelectDialog, StandardListItem) => {
    "use strict";

    return Controller.extend("com.mindsprint.codesprint.controller.Dashboard", {
        onInit: function () {           
        },

        onNavBackToMain: function () {
          
                var that = this;
                var oRouter = sap.ui.core.UIComponent.getRouterFor(that);       
                oRouter.navTo("RouteMain", {}, true);
            
        },

        OnApplist: function () {
            var that = this;
            var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
            oRouter.navTo("ApplicationList");
          
        },
       
        onBusinessProgress:function(){
            
            var that = this;
            var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
            oRouter.navTo("BusinessProg");
          
        },
        onRemedationPress:function(){
             var that = this;
             var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
            oRouter.navTo("Remedation");         

        },

        onEmailReportPress:function(){
            MessageToast.show("Email Report functionality is under development.");
        },

        _getAuditLogDialog:function(){
             if (!this._auditLogDialog) {
                this._auditLogDialog = Fragment.load({
                    id:         this.getView().getId(),
                    name:       "com.mindsprint.codesprint.fragment.AuditLog",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }
            return this._auditLogDialog;
        },

        onOpenAuditLogDialog: function() {
            this._getAuditLogDialog().then(function(oDialog) {
                oDialog.open();
            }).catch(function(error) {
                console.error("Error loading AuditLog fragment:", error);
                MessageBox.error("Failed to load Audit Log dialog");
            });
        },

        onCloseMatchedFioriAppsDialog: function() {
            this._getAuditLogDialog().then(function(oDialog) {
                oDialog.close();
            });
        },

        onProjectNameValueHelpRequest: function(oEvent) {
            var that = this;
            var oInput = oEvent.getSource();
            var aProjects = [];
            var oSelectDialog = null;
            
            // Show busy dialog
            var oBusyDialog = new BusyDialog({
                title: "Loading Project Names",
                text: "Please wait..."
            });
            oBusyDialog.open();

            // Get the OData model
            var oModel = this.getView().getModel();
            
            if (!oModel) {
                oBusyDialog.close();
                MessageBox.error("OData model not found");
                return;
            }

            // Call OData API with filter
            var sPath = "/F4PackagesSet";
            var mParameters = {
                urlParameters: {
                    $filter: "Iv_Flag eq 'L'"
                },
                success: function(oData) {
                    oBusyDialog.close();
                    
                    if (oData.results && oData.results.length > 0) {
                        aProjects = oData.results;
                        
                        // Create SelectDialog with live search functionality
                        oSelectDialog = new SelectDialog({
                            title: "Select Project Name",
                            noDataText: "No projects found",
                            searchPlaceholder: "Search project name...",
                            items: {
                                path: "/packages",
                                template: new StandardListItem({
                                    title: "{ProjectName}",
                                    description: "{Packages}"
                                })
                            },
                            liveChange: function(oLiveChangeEvent) {
                                var sSearchValue = oLiveChangeEvent.getParameter("value");
                                var aFilters = [];
                                
                                if (sSearchValue && sSearchValue.trim().length > 0) {
                                    var sSearchLower = sSearchValue.toLowerCase();
                                    
                                    // Create filters for both ProjectName and Packages fields
                                    aFilters.push(
                                        new Filter({
                                            filters: [
                                                new Filter("ProjectName", FilterOperator.Contains, sSearchValue),
                                                new Filter("Packages", FilterOperator.Contains, sSearchValue)
                                            ],
                                            and: false
                                        })
                                    );
                                }
                                
                                var oBinding = oLiveChangeEvent.getSource().getBinding("items");
                                if (oBinding) {
                                    oBinding.filter(aFilters);
                                }
                            },
                            search: function(oSearchEvent) {
                                var sSearchValue = oSearchEvent.getParameter("value");
                                var aFilters = [];
                                
                                if (sSearchValue && sSearchValue.trim().length > 0) {
                                    // Create filters for both ProjectName and Packages fields
                                    aFilters.push(
                                        new Filter({
                                            filters: [
                                                new Filter("ProjectName", FilterOperator.Contains, sSearchValue),
                                                new Filter("Packages", FilterOperator.Contains, sSearchValue)
                                            ],
                                            and: false
                                        })
                                    );
                                }
                                
                                var oBinding = oSearchEvent.getSource().getBinding("items");
                                if (oBinding) {
                                    oBinding.filter(aFilters);
                                }
                            },
                            confirm: function(oConfirmEvent) {
                                var aSelectedItems = oConfirmEvent.getParameter("selectedItems");
                                if (aSelectedItems && aSelectedItems.length > 0) {
                                    var sSelectedText = aSelectedItems[0].getTitle();
                                    oInput.setValue(sSelectedText);
                                }
                                oSelectDialog.close();
                            },
                            cancel: function() {
                                oSelectDialog.close();
                            }
                        });

                        // Set model for the dialog
                        var oDialogModel = new JSONModel({
                            packages: aProjects
                        });
                        oSelectDialog.setModel(oDialogModel);
                        oSelectDialog.open();
                    } else {
                        MessageBox.information("No projects found with the given filter criteria.");
                    }
                },
                error: function(oError) {
                    oBusyDialog.close();
                    var sErrorMsg = "Error loading projects";
                    if (oError.response && oError.response.body) {
                        sErrorMsg += ": " + oError.response.body;
                    }
                    MessageBox.error(sErrorMsg);
                    console.error("OData Error:", oError);
                }
            };

            oModel.read(sPath, mParameters);
        },
        
        getAuditLogData: function() {
            var that = this;
            var sProjectName = this.getView().byId("projectNameInput").getValue();
            
            if (!sProjectName) {
                MessageBox.warning("Please select a Project Name first.");
                return;
            }
            
            var oModel = this.getView().getModel();
            var sPath = "/LogstatusSet";
            var sFilter = "Project eq '" + sProjectName + "' and Packagename eq '' and Sysid eq ''";
            
            var mParameters = {
                urlParameters: {
                    $filter: sFilter
                },

                success: function(oData) {
                    if (oData && oData.results && oData.results.length > 0) {
                       that.getOwnerComponent().getModel("localModel").setProperty("/AuditLogData", oData.results);
                    } else {
                        MessageBox.information("No audit log entries found for the selected project.");
                    }
                },
                error: function(oError) {
                    var sErrorMsg = "Error loading audit log data";
                    if (oError.response && oError.response.body) {
                        sErrorMsg += ": " + oError.response.body;
                    }
                    MessageBox.error(sErrorMsg);
                    console.error("OData Error:", oError);
                }
            };

            oModel.read(sPath, mParameters);
        }   

        
      
    });
});