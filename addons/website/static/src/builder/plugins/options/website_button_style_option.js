import { useDomState } from "@html_builder/core/utils";
import { closestPath, findNode } from "@html_editor/utils/dom_traversal";
import { registry } from "@web/core/registry";
import { ButtonStyleOption } from "@html_builder/plugins/button_style_option";

export class WebsiteButtonStyleOption extends ButtonStyleOption {
    static id = "website_button_style_option";
    static template = "website.WebsiteButtonStyleOption";
    static dependencies = ["customizeWebsite"];

    setup() {
        super.setup();

        this.buttonStyle = this.getButtonStyle();
        this.websiteDOMState = useDomState((el) => ({
            colorCombinationClass: this.findColorCombination(el),
        }));
    }

    findColorCombination(el) {
        const ccClasses = ["o_cc1", "o_cc2", "o_cc3", "o_cc4", "o_cc5"];
        let matchedClass;
        findNode(closestPath(el), (node) => {
            matchedClass = ccClasses.find((cls) => node.classList?.contains(cls));
            return !!matchedClass;
        });
        return matchedClass !== undefined ? matchedClass : ccClasses[0];
    }

    goToThemeTab() {
        this.env.editColorCombination(
            parseInt(this.websiteDOMState.colorCombinationClass.replace("o_cc", ""))
        );
    }

    getButtonStyle() {
        // Poperties common to all variants (primary, secondary, custom)
        const commonProperties = {
            borderRadius: {
                variable: "btn-border-radius",
                property: "border-radius",
            },
            fontFamily: {
                variable: "buttons-font",
                property: "font-family",
            },
        };

        let buttonStyle = "";
        for (const { variable, property } of Object.values(commonProperties)) {
            const value = this.dependencies.customizeWebsite.getWebsiteVariableValue(variable);
            buttonStyle += `${property}: ${value}; `;
        }
        return buttonStyle;
    }
}

registry.category("website-options").add(WebsiteButtonStyleOption.id, WebsiteButtonStyleOption);
