import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";
import { Rules, StyleInfo } from "./style_models";

export class LayoutStrategyPlugin extends Plugin {
    static id = "layoutStrategy";
    static dependencies = ["layoutSnapshotCache", "style", "vDom"];
    resources = {
        on_apply_layout_strategies_handlers: this.applyLayoutStrategies.bind(this),
        node_layout_strategy_analysis_processors: this.provideInlineStyleAnalysis.bind(this),
        template_node_processors: this.processAttributes.bind(this),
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
                nodeAnalysis.styleInfo?.applyOnElement(nodeInfo.fragment.firstElementChild);
            }
            console.log(nodeAnalysis, nodeAnalysis.nodeInfo.strategy.replace("Strategy", ""));
        }
    }

    // TODO EGGMAIL: is it possible that some attributes from the templateNode
    // should be moved on a layout strategy node? If so, maybe we should
    // get "attributeInfo" from nodeAnalysis, like for styleInfo?
    processAttributes(templateNode, nodeInfo) {
        if (templateNode.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        const attributeRules = this.processThrough(
            "attribute_rules_processors",
            new Rules({ defaultAllowed: true })
        );
        const attributes = new Map(
            templateNode.getAttributeNames().map((name) => [name, templateNode.getAttribute(name)])
        );
        attributeRules.processData(attributes, {
            getRuleArgs: (attributeValue) => [attributeValue, nodeInfo],
            onFail: (attributeName, attributeValue) => {
                if (
                    !this.delegateTo("update_invalid_template_node_attribute_overrides", {
                        attributeName,
                        attributeValue,
                        nodeInfo,
                        templateNode,
                    })
                ) {
                    templateNode.removeAttribute(attributeName);
                }
            },
            onMiss: (attributeName) => {
                if (
                    !this.delegateTo("define_missing_template_node_attribute_overrides", {
                        attributeName,
                        nodeInfo,
                        templateNode,
                    })
                ) {
                    console.warn(
                        `Attribute ${attributeName} is missing on a templateNode`,
                        templateNode
                    );
                }
            },
        });
        return templateNode;
    }

    // TODO EGGMAIL NOW: consider inline style analysis in layout_strategy_plugin
    // and other strategy plugins
    provideInlineStyleAnalysis(nodeAnalysis) {
        const { nodeInfo } = nodeAnalysis;
        if (nodeInfo.referenceNode.nodeType !== Node.ELEMENT_NODE) {
            return nodeAnalysis;
        }
        const propertyRules = this.processThrough("property_rules_processors", new Rules());
        const styleInfo = this.getStyleInfo(nodeInfo.referenceNode);
        const filteredStyleInfo = new StyleInfo();
        propertyRules.processData(styleInfo, {
            getRuleArgs: (propertyInfo) => [propertyInfo.value, nodeInfo],
            onPass: (propertyName, propertyInfo) => {
                filteredStyleInfo.set(propertyName, propertyInfo);
            },
            onMiss: (propertyName) => {
                // TODO EGGMAIL NOW: special values like unset, inherit, ... must
                // be handled (either computed style or search parents), need to
                // check units and other values too
                // TODO EGGMAIL: search parents before applying computed style?
                filteredStyleInfo.setProperty(
                    propertyName,
                    this.getStylePropertyValue(nodeInfo.referenceNode)
                );
            },
        });
        nodeAnalysis.styleInfo = filteredStyleInfo.toSorted();
        return nodeAnalysis;
    }
}

registry
    .category("mail-html-conversion-core-plugins")
    .add(LayoutStrategyPlugin.id, LayoutStrategyPlugin);
