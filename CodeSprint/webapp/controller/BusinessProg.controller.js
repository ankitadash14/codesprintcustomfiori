sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",

], function (Controller, JSONModel) {
  "use strict";

  return Controller.extend("com.mindsprint.codesprint.controller.BusinessProg", {



    onInit: function () {
    },
    onNavBack: function () {
      var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
      oRouter.navTo("Dashboard");
    },

  });
});