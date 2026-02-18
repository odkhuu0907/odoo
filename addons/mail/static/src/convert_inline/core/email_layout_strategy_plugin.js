import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";

export class LayoutStrategyPlugin extends Plugin {
    static id = "layoutStrategy";
    static dependencies = ["vDom"];
    resources = {
        on_apply_layout_strategies_handlers: this.applyLayoutStrategies.bind(this),
        template_node_created_handlers: this.cleanupAttributes.bind(this),
    };

    applyLayoutStrategies() {
        // TODO EGGMAIL: create a tree walker to go over every node in the reference
        // every node should have a "strategy" resulting in a fragment, even if
        // it's ignore/do nothing/skip descendants
        // treeWalker could/should ignore descendants of nodes where the strategy
        // is to ignore descendants
        // review current rendering loop and how it applies fragments
        const rejectedNodes = new WeakSet();
        const treeWalker = this.createReferenceTreeWalker((node) => {
            if (rejectedNodes.has(node)) {
                // TODO EGGMAIL: evaluate if we should apply the Reject strategy
                // on rejectedNodes instead of rejecting them here?
                // or we can just ignore nodes without a strategy during vdom
                return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        });
        let node = treeWalker.root;
        do {
            const nodeInfo = this.getNodeInfo(node);
            this.applyLayoutStrategy(nodeInfo);
            if (nodeInfo.isDiscarded) {
                this.processChildNodes(node, (child) => {
                    rejectedNodes.add(child);
                });
            }
        } while ((node = treeWalker.nextNode()));
    }

    applyLayoutStrategy(nodeInfo) {
        if (!nodeInfo.hasLayoutStrategy) {
            // Allow plugins to provide more information before choosing a layout strategy
            const nodeAnalysis = this.processThrough("node_layout_strategy_analysis_processors", {
                nodeInfo,
            });
            if (!this.delegateTo("apply_layout_strategy_overrides", nodeAnalysis)) {
                // Define default layout strategy (use an exact clone in the final render)
                nodeInfo.defineLayoutStrategy({ strategy: LayoutStrategyPlugin.id });
            }
            console.log(nodeAnalysis, nodeAnalysis.nodeInfo.strategy.replace("Strategy", ""));
        }
    }

    // TODO EGGMAIL: evaluate if some classes/data-attributes are used in python
    // and should be allowed.
    /**
     * Remove irrelevant attributes from the sent email to minimize size
     */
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
}

registry
    .category("mail-html-conversion-core-plugins")
    .add(LayoutStrategyPlugin.id, LayoutStrategyPlugin);
