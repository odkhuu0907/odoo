import { assignDefaultElementOptions, LayoutCell, LayoutRow } from "../core/layout_models";

export class HybridFluidRow extends LayoutRow {
    static template = "mail.HybridFluidRow";
    constructor(options = {}) {
        const refs = options.refs ?? {};
        options.refs = refs;
        refs.root = assignDefaultElementOptions(refs.root, {
            // TODO EGGMAIL: RTL check
            styles: {
                "text-align": "left",
            },
        });
        super(options);
        this.setAttributes({
            classNames: "o-ci-hybrid-fluid-row",
            styles: {
                "font-size": 0,
            },
        });
    }
}

export class HybridFluidCell extends LayoutCell {
    static template = "mail.HybridFluidCell";
    constructor(options = {}) {
        const refs = options.refs ?? {};
        options.refs = refs;
        refs.root = assignDefaultElementOptions(refs.root, {
            styles: {
                "max-width": "100%",
                "vertical-align": "top",
            },
        });
        refs.styleContext = assignDefaultElementOptions(refs.styleContext, {
            // TODO EGGMAIL: RTL check
            styles: {
                "text-align": "left",
                "font-size": "14px",
            },
        });
        super(options);
        this.setAttributes({
            classNames: "o-ci-hybrid-fluid-cell",
            styles: {
                display: "inline-block",
                width: "100%",
            },
        });
    }
}

export class HybridFluidEmptyCell extends HybridFluidCell {
    constructor() {
        super(...arguments);
        this.setAttributes({
            styles: {
                height: 0,
            },
        });
    }
}
