import { Plugin } from "@html_editor/plugin";

/**
 * @typedef {((args: {isMobileView: boolean}) => ())[]} on_mobile_view_switched_handlers
 * called on switch between viewing a small screen and a large screen
 */

export class MobileViewPlugin extends Plugin {
    static id = "mobileView";

    setup() {
        this.isMobileView = this.config.isMobileView(this.editable);
        this.reszeObserver = new ResizeObserver(() => {
            const isMobileView = this.config.isMobileView(this.editable);
            if (this.isMobileView !== isMobileView) {
                this.isMobileView = isMobileView;
                this.trigger("on_mobile_view_switched_handlers", { isMobileView });
            }
        });
        this.reszeObserver.observe(this.editable);
        this._cleanups.push(() => {
            this.reszeObserver.disconnect();
        });
    }
}
