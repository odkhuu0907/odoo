import { xml } from "@odoo/owl";
import { renderToFragment } from "@web/core/utils/render";

export class NodePositionManager extends Array {
    registerNodes(nodes) {
        const nodeIds = [];
        for (const node of nodes) {
            nodeIds.push(this.length);
            this.push(node);
        }
        return nodeIds;
    }

    setNodePositions(fragment) {
        for (const nodePosition of fragment.querySelectorAll("node-position[data-id]")) {
            const node = this[nodePosition.dataset.id];
            if (node) {
                nodePosition.before(this[nodePosition.dataset.id]);
            }
            nodePosition.remove();
        }
    }

    renderContext(nodes) {
        return {
            nodeIds: this.registerNodes(nodes),
        };
    }

    get template() {
        return "mail.NodePositionManager";
    }
}

class SetMap extends Map {
    stringSeparator = " ";
    get(key) {
        if (!this.has(key)) {
            this.set(key, new Set());
        }
        return super.get(key);
    }
    union(iterable, key) {
        return this.applySetOperation(iterable, key, "union");
    }
    intersection(iterable, key) {
        return this.applySetOperation(iterable, key, "intersection");
    }
    difference(iterable, key) {
        return this.applySetOperation(iterable, key, "difference");
    }
    applySetOperation(iterable, key, operation) {
        if (typeof iterable === "string") {
            iterable = iterable.split(this.stringSeparator).filter(Boolean);
        }
        return this.set(key, this.get(key)[operation](new Set(iterable)));
    }
}

class ObjectMap extends Map {
    get(key) {
        if (!this.has(key)) {
            this.set(key, {});
        }
        return super.get(key);
    }
    assign(source, key) {
        return Object.assign(this.get(key), source);
    }
}

/**
 * @typedef {Object} ElementOptions
 * @property {Object<string, string>} [attributes={}]
 * @property {string|Iterable<string>} [classNames=""]
 * @property {Object<string, string>} [styles={}]
 */

export function assignDefaultElementOptions(options = {}, defaultOptions = {}) {
    if (defaultOptions.attributes) {
        options.attributes ??= {};
        for (const [name, value] of Object.entries(defaultOptions.attributes)) {
            options.attributes[name] ??= value;
        }
    }
    if (defaultOptions.classNames) {
        options.classNames ??= defaultOptions.classNames;
    }
    if (defaultOptions.styles) {
        options.styles ??= {};
        for (const [name, value] of Object.entries(defaultOptions.styles)) {
            options.styles[name] ??= value;
        }
    }
    return options;
}

export class LayoutModel {
    static template = xml``;
    refToAttributes = new ObjectMap();
    refToClassNames = new SetMap();
    refToStyles = new ObjectMap();

    /**
     * @param {Object} [options={}]
     * @param {Object<string, ElementOptions>} [options.refs={}] assign ElementOptions to named template refs
     */
    constructor({ refs = {} } = {}) {
        // TODO EGGMAIL: maybe remove the generic class?
        // Generic class for every layoutModel root element
        this.setAttributes({ classNames: "o-ci" });

        for (const [ref, options] of Object.entries(refs)) {
            this.setAttributes(options, ref);
        }
    }

    get template() {
        return this.constructor.template;
    }

    /**
     * @param {ElementOptions} options
     * @param {string} ref named ref (@see renderAttributes calls) in the template
     */
    setAttributes({ attributes = {}, classNames = "", styles = {} } = {}, ref = "root") {
        this.refToAttributes.assign(attributes, ref);
        this.refToStyles.assign(styles, ref);
        this.refToClassNames.union(classNames, ref);
    }

    renderAttributes(ref = "root") {
        return Object.assign(
            {},
            this.refToAttributes.get(ref),
            { class: [...this.refToClassNames.get(ref).values()].join(" ") || undefined },
            {
                style:
                    Object.entries(this.refToStyles.get(ref))
                        .filter((entry) => Boolean(entry[1]))
                        .map((entry) => `${entry.join(":")};`)
                        .join("") || undefined,
            }
        );
    }

    renderContext(nodePositionManager) {
        return { model: this, nodePositionManager };
    }

    renderToFragment() {
        const nodePositionManager = new NodePositionManager();
        const fragment = renderToFragment(this.template, this.renderContext(nodePositionManager));
        nodePositionManager.setNodePositions(fragment);
        return fragment;
    }
}

export class LayoutTable extends LayoutModel {
    rows = [];

    addRow(row) {
        this.rows.push(row);
    }
}

export class LayoutRow extends LayoutModel {
    cells = [];

    addCell(cell) {
        this.cells.push(cell);
    }
}

export class LayoutCell extends LayoutModel {
    constructor({ childNodes = [] } = {}) {
        super(...arguments);
        this.childNodes = childNodes;
    }
}
