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
        attribute_rules_processors: this.provideAttributeRules.bind(this),
        is_blocked_rule_selector_predicates: this.blockUserContextSelectors.bind(this),
        should_use_discard_strategy_predicates: this.isInvisible.bind(this),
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
    // and should be allowed. Use `update_invalid_template_node_attribute_overrides`
    // to allow some classes/data-attributes
    /**
     * Remove irrelevant attributes from the sent email to minimize size
     */
    provideAttributeRules(rules) {
        rules.block(/data-.+/);
        rules.block("class");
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
