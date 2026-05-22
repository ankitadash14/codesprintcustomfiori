sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
], (Controller,routing) => {
    "use strict";

    return Controller.extend("com.mindsprint.codesprint.controller.MergeComplete", {
        onInit: function () {
            console.log(this.getOwnerComponent().getModel("myLocalModel"));
            var oData = {
                priorities: [
                    { level: "High Priority", count: 234, type: "red" },
                    { level: "Medium Priority", count: 789, type: "blue" },
                    { level: "Low Priority", count: 811, type: "green" }
                ]
            };
            var oModel = new sap.ui.model.json.JSONModel(oData);
            this.getView().setModel(oModel, "priorityModel");
            var that=this;
            that.Applist = new sap.ui.xmlfragment("com.mindsprint.codesprint.fragment.Applist", that);
            that.oView.addDependent(that.Applist);
        },

        OnApplist: function () {
            this.Applist.open();
        },
        onCloseappfragment:function(){
             this.Applist.close();
        },
        onBusinessProgress:function(){
          var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
    oRouter.navTo("BusinessProg");

        },
        onRemedationPress:function(){
           var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
    oRouter.navTo("Remedation"); 
        }
    });
});