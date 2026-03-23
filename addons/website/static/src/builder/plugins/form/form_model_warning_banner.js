import { BaseOptionComponent } from "@html_builder/core/base_option_component";
import { onWillStart, onWillUpdateProps } from "@odoo/owl";
import { useState } from "@web/owl2/utils";
import { _t } from "@web/core/l10n/translation";

export class FormModelWarningBanner extends BaseOptionComponent {
    static template = "website.FormModelWarningBanner";
    static dependencies = ["websiteFormOption"];
    static props = {
        models: Array,
        activeForm: { type: Object, optional: true },
    };

    setup() {
        super.setup();
        this.state = useState({
            showWarning: false,
            message: "",
        });
        this.prepareFormModel = this.dependencies.websiteFormOption.prepareFormModel;
        onWillStart(() => this.handleProps(this.props));
        onWillUpdateProps((props) => this.handleProps(props));
    }

    async handleProps(props) {
        const el = this.env.getEditingElement();
        const model = props.activeForm;

        if (!el || !model) {
            this.state.showWarning = false;
            return;
        }

        const formInfo = await this.prepareFormModel(el, model);
        const field = formInfo?.fields?.[0];

        if (!field) {
            return;
        }

        if (field.name !== "email_to" && field.records.length === 0) {
            this.state.message =
                field.noRecordMessage ||
                _t(
                    "To be able to use this model in a form, you must first create a record for it."
                );
            this.state.showWarning = true;
        }
    }
}
