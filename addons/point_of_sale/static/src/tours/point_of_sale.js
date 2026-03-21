import { _t } from "@web/core/l10n/translation";
import { markup } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { stepUtils } from "@web_tour/tour_utils";

registry.category("web_tour.tours").add("point_of_sale_tour", {
    steps: () => [
        stepUtils.showAppsMenuItem(),
        {
            isActive: ["community"],
            trigger: '.o_app[data-menu-xmlid="point_of_sale.menu_point_root"]',
            content: markup(_t("Ready to launch your <b>point of sale</b>?")),
            tooltipPosition: "right",
            run: "click",
        },
        {
            isActive: ["enterprise"],
            trigger: '.o_app[data-menu-xmlid="point_of_sale.menu_point_root"]',
            content: markup(_t("Ready to launch your <b>point of sale</b>?")),
            tooltipPosition: "bottom",
            run: "click",
        },
        {
            trigger:
                ".o_kanban_view .shop-scenarios .pos-scenario-card:has(.card-body .card-title:contains('Clothes'))",
            content: markup(_t("Create your first clothes shop")),
            tooltipPosition: "bottom",
            run: "click",
        },
        {
            trigger: ".o_kanban_view .o_kanban_record .o_widget_pos_open_ui_button .btn-primary",
            content: markup(_t("Create a new session")),
            tooltipPosition: "bottom",
            run: "click",
        },
        {
            trigger: ".pos .modal-content .modal-footer .btn-primary:contains('Open Register')",
            content: markup(_t("Open your register to start selling!")),
            tooltipPosition: "bottom",
            run: "click",
        },
        {
            trigger: ".pos .pos-topheader .navbar-menu .orders-button",
            content: markup(_t("View your orders here")),
            tooltipPosition: "bottom",
            run: "click",
        },
    ],
});
