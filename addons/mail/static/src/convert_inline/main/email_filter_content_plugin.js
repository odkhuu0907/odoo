import { Plugin } from "../plugin";
import { EMAIL_DESKTOP_DIMENSIONS } from "../hooks";
import { registry } from "@web/core/registry";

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

    isInvisible({ nodeInfo }) {
        let { rect } = this.getLayoutBlock(nodeInfo.referenceNode, EMAIL_DESKTOP_DIMENSIONS) ?? {};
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
