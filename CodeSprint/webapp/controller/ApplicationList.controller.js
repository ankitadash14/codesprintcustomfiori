

sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageToast",
    "sap/ui/core/Fragment",
    "sap/m/BusyDialog"
    //'com/mindsprint/codesprint/js/libs/lz-string',
	//'com/mindsprint/codesprint/js/libs/fflate'
], function (Controller, JSONModel, Filter, FilterOperator, Sorter, MessageToast, Fragment, BusyDialog, lzstring, fflate) {
    "use strict";

    return Controller.extend("com.mindsprint.codesprint.controller.ApplicationList", {

        /* ═══════════════════════════════════════════
           LIFECYCLE
        ════════════════════════════════════════════ */
        onInit: function () {
             this._oBusyDialog = new BusyDialog({
                title: "Loading",
                text: "Fetching data..."
            });

            // ── Sample data (replace with real OData binding) ──
            var oData = {
                results: [
                    { TechName: "MM60",  AppName: "MM_SRV",        FioriAppId: "F0123", FioriAppName: "Manage Purchase Orders",   Similarity: "92" },
                    { TechName: "VL01N", AppName: "DELIVERY_SRV",  FioriAppId: "F0456", FioriAppName: "Create Outbound Delivery", Similarity: "78" },
                    { TechName: "VA01",  AppName: "SALESORDER_SRV", FioriAppId: "F0789", FioriAppName: "Create Sales Order",       Similarity: "45" },
                    { TechName: "FB50",  AppName: "JOURNALENTRY_SRV",FioriAppId:"F1011", FioriAppName: "Post Journal Entry",       Similarity: "88" },
                    { TechName: "ME21N", AppName: "PO_SRV",         FioriAppId: "F1213", FioriAppName: "Create Purchase Order",    Similarity: "65" }
                ],
                // UI state
                sortColumn: "",
                sortOrder:  "None"
            };

            var oModel = new JSONModel(oData);
            this.getView().setModel(oModel, "matchedApps");

            // Keep a copy of active filters & sorters
            this._aFilters  = [];
            this._aSorters  = [];
            this._sSearchQuery = "";

            this._updateTableTitle();
        },

        onNavBackToDashboard: function () {
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("Dashboard");
        },
 

        getRelevantStandardFioriApps: function () {
            

            var oBusyDialog = new BusyDialog();
            oBusyDialog.open();
            var that = this;

            // 1. Get your OData results array (replace with your actual model data)
            var aPayload = this.getOwnerComponent().getModel("localModel").getProperty("/CustomAppData").slice(300);
            
            // Remove unnecessary __metadata to reduce size
            aPayload = aPayload.map(function(item) {
                var clean = Object.assign({}, item);
                delete clean.__metadata;
                return clean;
            });

           
                 
            var settings = {
                "url": "https://App-Matcher-intelligent-ostrich-cu.cfapps.us10-001.hana.ondemand.com/match_app",
                "method": "POST",
                "headers": {
                    "Content-Type": "application/json"
                },
                "data": JSON.stringify(aPayload)
            };

         

            jQuery.ajax(settings)
    .done(function (aResponse) {
        oBusyDialog.close();
        

        // 4. Merge OData data + API response by index
        var aMerged = aPayload.map(function (oItem, i) {
            var oMatch = Array.isArray(aResponse) ? aResponse[i] : aResponse;
            var fSimilarity = parseFloat(oMatch.similarity) || 0;
            return {
                Module:            oItem.Module,
                TechName:          oItem.TechName,
                AppName:           oMatch.query,                
                FioriAppId:        oMatch.app_id,
                AppLauncherTitle:  oMatch.app_launcher_title_subtitle,
                FioriAppName:      oMatch.app_name,
                Similarity:        fSimilarity,
                SimilarityPercent: Math.round(fSimilarity * 100)
            };
        });

   
        that.getOwnerComponent().getModel("localModel").setProperty("/relevantStdApps", aMerged);

       // Load and display the fragment with table
       that._getMatchedFioriAppsDialog().then(function (oDialog) {
           console.log("Dialog loaded successfully");
           oDialog.open();
       }).catch(function (oError) {
           console.error("Failed to load matched fiori apps dialog:", oError);
           sap.m.MessageBox.error("Failed to display results: " + (oError.message || "Unknown error"));
       });

    })
    .fail(function (oError) {
        oBusyDialog.close();
        console.error("API call failed:", oError);
        var sMessage = "Failed to fetch matched applications";
        if (oError.status === 0) {
            sMessage += " - CORS or network error";
        } else if (oError.statusText) {
            sMessage += " - " + oError.statusText;
        }
        sap.m.MessageBox.error(sMessage);
    });



        },

        /* ═══════════════════════════════════════════
           SEARCH  –  live + submit
        ════════════════════════════════════════════ */
        onSearchLiveChange: function (oEvent) {
            this._sSearchQuery = oEvent.getParameter("newValue");
            this._applyFiltersAndSearch();
        },

        onSearch: function (oEvent) {
            this._sSearchQuery = oEvent.getParameter("query");
            this._applyFiltersAndSearch();
        },

        /* ═══════════════════════════════════════════
           FILTER  –  ViewSettingsDialog
        ════════════════════════════════════════════ */
        onFilterPress: function () {
            this._getViewSettingsDialog("filter").then(function (oDialog) {
                oDialog.open("filter");
            });
        },

        /* ═══════════════════════════════════════════
           SORT  –  ViewSettingsDialog
        ════════════════════════════════════════════ */
        onSortPress: function () {
            this._getViewSettingsDialog("sort").then(function (oDialog) {
                oDialog.open("sort");
            });
        },

        /* ── ViewSettingsDialog confirm ── */
        onViewSettingsConfirm: function (oEvent) {
            var oSortItem     = oEvent.getParameter("sortItem");
            var bDescending   = oEvent.getParameter("sortDescending");
            var aFilterItems  = oEvent.getParameter("filterItems");

            // SORT
            this._aSorters = [];
            if (oSortItem) {
                this._aSorters.push(new Sorter(oSortItem.getKey(), bDescending));
                // Update sort indicator in model
                var oModel = this.getView().getModel("matchedApps");
                oModel.setProperty("/sortColumn", oSortItem.getKey());
                oModel.setProperty("/sortOrder", bDescending ? "Descending" : "Ascending");
            }

            // FILTER (from ViewSettingsDialog)
            this._aFilters = [];
            if (aFilterItems && aFilterItems.length > 0) {
                aFilterItems.forEach(function (oItem) {
                    // Each filterItem key is  "<Path>__<value>"  (see Fragment)
                    var aParts = oItem.getKey().split("__");
                    this._aFilters.push(new Filter(aParts[0], FilterOperator.EQ, aParts[1]));
                }.bind(this));
            }

            this._applyFiltersAndSearch();
            this._updateFilterLabel(aFilterItems ? aFilterItems.length : 0);
        },

        /* ═══════════════════════════════════════════
           COLUMN HEADER SORT  (click on column header btn)
        ════════════════════════════════════════════ */
        onColumnSort: function (oEvent) {
            var oBtn      = oEvent.getSource();
            var sColumn   = oBtn.data("column");
            var oModel    = this.getView().getModel("matchedApps");
            var sCurrent  = oModel.getProperty("/sortColumn");
            var sOrder    = oModel.getProperty("/sortOrder");

            var bDescending = false;
            if (sCurrent === sColumn && sOrder === "Ascending") {
                bDescending = true;
            }

            oModel.setProperty("/sortColumn", sColumn);
            oModel.setProperty("/sortOrder", bDescending ? "Descending" : "Ascending");

            this._aSorters = [new Sorter(sColumn, bDescending)];
            this._applyFiltersAndSearch();
        },

        /* ═══════════════════════════════════════════
           ROW / ITEM EVENTS
        ════════════════════════════════════════════ */
        onItemPress: function (oEvent) {
            var oItem    = oEvent.getSource();
            var oContext = oItem.getBindingContext("matchedApps");
            var oData    = oContext.getObject();
            MessageToast.show("Selected: " + oData.FioriAppName);
            // → Navigate to detail page if needed
        },

        onFioriIdPress: function (oEvent) {
            var oSource  = oEvent.getSource();
            var oContext = oSource.getBindingContext("matchedApps");
            var sId      = oContext.getProperty("FioriAppId");
            // Open SAP Fiori Apps Library or navigate
            sap.m.URLHelper.redirect(
                "https://fioriappslibrary.hana.ondemand.com/sap/fix/externalViewer/#/detail/Apps(" + sId + ")/S24",
                true
            );
        },

        onRowSelect: function (oEvent) {
            // Handle single-row selection if needed
        },

        /* ═══════════════════════════════════════════
           EXPORT BUTTON  (header-right)
        ════════════════════════════════════════════ */
        onExportPress: function () {
             var aResults = this.getOwnerComponent().getModel("localModel").getProperty("/TotalAppModel");
            // Requires sap.ui.export library
            sap.ui.require(["sap/ui/export/Spreadsheet"], function (Spreadsheet) {
                var oTable  = this.byId("matchedAppsTable");
                

                var aColumns = [
                    { label: "Tech Name",       property: "TechName"     },
                    { label: "Module", property: "Module"      },
                    { label: "App Name",     property: "AppName"   },
                    { label: "Fiori App Type",   property: "Apptyp" },
                    { label: "Standard/Custom",     property: "Stdcustom"   }
                ];

                var oSettings = {
                    workbook: { columns: aColumns },
                    dataSource: aResults,
                    fileName: "TotalApplications.xlsx"
                };

                var oSheet = new Spreadsheet(oSettings);
                oSheet.build().finally(function () { oSheet.destroy(); });
            }.bind(this));
        },

 

        /* ═══════════════════════════════════════════
           PRIVATE HELPERS
        ════════════════════════════════════════════ */

        /**
         * Combines search-box text filter with any active dialog filters,
         * then re-binds the table.
         */
        _applyFiltersAndSearch: function () {
            var aAll = [].concat(this._aFilters);

            if (this._sSearchQuery && this._sSearchQuery.trim() !== "") {
                var sQ = this._sSearchQuery.trim();
                // OR-filter across all searchable columns
                aAll.push(new Filter({
                    filters: [
                        new Filter("TechName", FilterOperator.Contains, sQ),
                        new Filter("AppName",  FilterOperator.Contains, sQ),
                        new Filter("Module",  FilterOperator.Contains, sQ),
                        new Filter("Apptyp", FilterOperator.Contains, sQ)
                    ],
                    and: false   // OR
                }));
            }

            var oTable   = this.byId("matchedAppsTable");
            var oBinding = oTable.getBinding("items");
            oBinding.filter(aAll, "Application");
            oBinding.sort(this._aSorters);
            this._updateTableTitle();
        },

        /** Update the table header title with current item count */
        _updateTableTitle: function () {
            var oTable = this.byId("matchedAppsTable");
            if (!oTable) { return; }
            var oBinding = oTable.getBinding("items");
            var iCount   = oBinding ? oBinding.getLength() : 0;
            this.byId("tableTitle").setText("Matched Applications (" + iCount + ")");
        },

        /** Show/hide the active-filter label in the sub-header toolbar */
        _updateFilterLabel: function (iCount) {
            var oLabel = this.byId("filterInfoLabel");
            if (iCount > 0) {
                oLabel.setText("Active Filters: " + iCount);
                oLabel.setVisible(true);
            } else {
                oLabel.setVisible(false);
            }
        },

        /**
         * Lazy-load the ViewSettingsDialog fragment (shared for both
         * Sort and Filter tabs).
         */
        _getViewSettingsDialog: function (sInitialTab) {
            if (!this._pViewSettingsDialog) {
                this._pViewSettingsDialog = Fragment.load({
                    id:         this.getView().getId(),
                    name:       "com.example.app.fragment.ViewSettings",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }
            return this._pViewSettingsDialog;
        },

        /**
         * Lazy-load the MatchedFioriApps dialog fragment with table
         */
        _getMatchedFioriAppsDialog: function () {
            if (!this._pMatchedFioriAppsDialog) {
                this._pMatchedFioriAppsDialog = Fragment.load({
                    id:         this.getView().getId(),
                    name:       "com.mindsprint.codesprint.fragment.MatchedFioriApps",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }
            return this._pMatchedFioriAppsDialog;
        },

        /**
         * Close the matched fiori apps dialog
         */
        onCloseMatchedFioriAppsDialog: function () {
            this._getMatchedFioriAppsDialog().then(function (oDialog) {
                oDialog.close();
            });
        },

        /**
         * Handle similarity slider change event
         * Filters the table to show only items with SimilarityPercent >= slider value
         */
        onSimilaritySliderChange: function (oEvent) {
            var iSliderValue = oEvent.getParameter("value");
            var oLocalModel = this.getOwnerComponent().getModel("localModel");
            
            // Update the model with the current slider value
            oLocalModel.setProperty("/similarityThreshold", iSliderValue);
            
            // Get the dialog table
            var oDialog = this.byId("matchedFioriAppsDialog");
            if (!oDialog) {
                return;
            }
            
            var oTable = oDialog.byId ? oDialog.byId("matchedFioriAppsTable") : this.byId("matchedFioriAppsTable");
            if (!oTable) {
                return;
            }
            
            // Create filter for items with SimilarityPercent >= slider value
            var oFilter = new Filter("SimilarityPercent", FilterOperator.GE, iSliderValue);
            
            // Apply filter to the table binding
            var oBinding = oTable.getBinding("items");
            if (oBinding) {
                oBinding.filter([oFilter], "Application");
            }
        }

    });
});