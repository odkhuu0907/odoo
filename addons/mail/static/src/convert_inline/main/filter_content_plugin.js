import { DIMENSIONS } from "../hooks";
import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";

const { DESKTOP } = DIMENSIONS;
const BLOCKED_PSEUDO_CLASSES = new Set([
    "active",
    "focus",
    "focus-within",
    "hover",
    "link",
    "target",
    "visited",
]);

export class FilterContentPlugin extends Plugin {
    static id = "filterContent";
    static dependencies = ["layoutSnapshotCache", "responsive"];
    resources = {
        is_blocked_rule_selector_predicates: this.blockUserContextSelectors.bind(this),
        should_use_discard_strategy_predicates: this.isInvisible.bind(this),
        template_node_processors: this.cleanupAttributes.bind(this),
    };

    blockUserContextSelectors(complexSelector) {
        if (
            complexSelector.simpleSelectorList.some(
                (simpleSelector) =>
                    simpleSelector.prefix === "::" || // Block pseudo-element
                    (simpleSelector.prefix === ":" && // Block user-context-related pseudo-class
                        BLOCKED_PSEUDO_CLASSES.has(simpleSelector.content))
            )
        ) {
            return true;
        }
    }

    // TODO EGGMAIL: evaluate if some classes/data-attributes are used in python
    // and should be allowed.
    /**
     * Remove irrelevant attributes from the sent email to minimize size
     */
    // TODO EGGMAIL: modify to use rules
    cleanupAttributes({ nodeInfo, templateNode }) {
        if (templateNode.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        const { blockedAttributes, allowedDataAttributes, allowedClassNames } = this.processThrough(
            "template_node_filter_attributes_processors",
            {
                allowedDataAttributes: new Set(), // By default, all data attributes are blocked
                allowedClassNames: new Set(), // By default, all class names are blocked
                blockedAttributes: new Set(), // By default, all other attributes are allowed
            },
            { nodeInfo, templateNode }
        );
        for (const { name: attrName } of [...templateNode.attributes]) {
            if (
                blockedAttributes.has(attrName) ||
                (attrName.startsWith("data-") && !allowedDataAttributes.has(attrName))
            ) {
                templateNode.removeAttribute(attrName);
            }
        }
        for (const className of [...templateNode.classList]) {
            if (!allowedClassNames.has(className)) {
                templateNode.classList.remove(className);
            }
        }
        if (templateNode.getAttribute("class") === "") {
            templateNode.removeAttribute("class");
        }
    }

    isInvisible({ nodeInfo }) {
        let { rect } = this.getLayoutBlock(nodeInfo.referenceNode, DESKTOP) ?? {};
        if (!rect) {
            rect = this.getBoundingClientRect(nodeInfo.referenceNode);
        }
        if (rect.width === 0 || rect.height === 0) {
            return true;
        }
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(FilterContentPlugin.id, FilterContentPlugin);
