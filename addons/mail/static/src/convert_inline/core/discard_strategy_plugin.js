import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";
import { withSequence } from "@html_editor/utils/resource";

export class DiscardStrategyPlugin extends Plugin {
    static id = "discardStrategy";
    resources = {
        apply_layout_strategy_overrides: withSequence(1, this.applyLayoutStrategy.bind(this)),
    };

    applyLayoutStrategy(nodeAnalysis) {
        if (!this.checkPredicates("should_use_discard_strategy_predicates", nodeAnalysis)) {
            return;
        }
        nodeAnalysis.nodeInfo.defineLayoutStrategy({
            strategy: DiscardStrategyPlugin.id,
            isDiscarded: true,
        });
        return true;
    }
}

registry
    .category("mail-html-conversion-core-plugins")
    .add(DiscardStrategyPlugin.id, DiscardStrategyPlugin);
