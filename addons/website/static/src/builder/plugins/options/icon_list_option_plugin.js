import { BuilderAction } from "@html_builder/core/builder_action";
import { Plugin } from "@html_editor/plugin";
import { registry } from "@web/core/registry";

class IconListOptionPlugin extends Plugin {
    static id = "iconListOption";
    resources = {
        so_content_addition_selectors: [".s_icon_list"],
        builder_actions: {
            ReplaceListIconAction,
        },
    };
}

export class ReplaceListIconAction extends BuilderAction {
    static id = "replaceListIcon";
    static dependencies = ["media"];

    async load() {
        return new Promise((resolve) => {
            const onClose = this.dependencies.media.openMediaDialog({
                visibleTabs: ["ICONS"],
                save: (iconEl) => resolve(iconEl),
            });
            onClose.then(resolve);
        });
    }

    apply({ editingElement, loadResult: savedIconEl }) {
        if (!savedIconEl) {
            return;
        }
        savedIconEl.style.display = "none";
        // Temporarily add the icon to the DOM to read its unicode.
        editingElement.appendChild(savedIconEl);
        const iconContent = getComputedStyle(savedIconEl, "::before").content;
        editingElement.removeChild(savedIconEl);
        const char = iconContent.replace(/['"]/g, "");
        // Convert the raw character to a readable "\fXXX" CSS escape.
        const iconUnicode = `"\\${char.charCodeAt(0).toString(16)}"`;
        editingElement.style.setProperty("--IconList__icon-content", iconUnicode);
    }
}

registry.category("website-plugins").add(IconListOptionPlugin.id, IconListOptionPlugin);
