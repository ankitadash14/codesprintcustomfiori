sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/mindsprint/codesprint/model/models",
    "sap/ui/core/routing/HashChanger"
], (UIComponent, models, HashChanger) => {
    "use strict";

    return UIComponent.extend("com.mindsprint.codesprint.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

          // this.setModel(models.createFLPModel(), "FLP");
			HashChanger.getInstance().replaceHash("");
            // enable routing
            this.getRouter().initialize();
        }
    });
});