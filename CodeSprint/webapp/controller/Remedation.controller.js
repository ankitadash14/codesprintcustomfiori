sap.ui.define([
  "sap/ui/core/mvc/Controller"
], (BaseController) => {
  "use strict";

  return BaseController.extend("com.mindsprint.codesprint.controller.Remedation", {
      onInit() {
       // this._loadTeamSize();
      },

      OnNavBackPress: function () {
        var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
      oRouter.navTo("Dashboard");

        },

        _loadTeamSize: function () {
    var oModel = this.getOwnerComponent().getModel();
 
    oModel.read("/CsheadSet", {
        urlParameters: {
            "$filter": "SystId eq 'S4P'",
            "$expand": "RemTimNav"
        },
     success: function (oData) {
 
    var oFirst = (oData.results && oData.results.length > 0)
        ? oData.results[0]
        : {};
 
    // Get Team Size
    var sTeamSize = "";
 
    if (
        oFirst.RemTimNav &&
        oFirst.RemTimNav.results &&
        oFirst.RemTimNav.results.length > 0
    ) {
        sTeamSize = oFirst.RemTimNav.results[0].TeamSize.trim();
    }
 
    // Get existing local model
    var oLocalModel = this.getView().getModel("localModel");
 
    // Set only required property
    oLocalModel.setProperty(
        "/RemediationTimelineModel/TeamSize",
        sTeamSize
    );
 
}.bind(this),
        error: function () {
            console.log("Failed to load Teamsize");
        }
    });
}
  });
 


});