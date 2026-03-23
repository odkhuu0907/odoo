from odoo.tests import tagged

from odoo.addons.sale.tests.test_sale_sections import TestSaleSections


@tagged("post_install", "-at_install")
class TestSaleManagementSections(TestSaleSections):
    def test_sale_order_section_templates(self):
        order = self.sections_sale_order
        section_line = order.order_line[1]

        def _get_templates():
            templates = self.env["sale.order.template"].get_section_templates(order.company_id.id)
            return self.env["sale.order.template"].browse([t["id"] for t in templates])

        # First save
        section_line.save_section_template()

        templates = _get_templates()
        self.assertEqual(len(templates), 1, "One new section template should be created")

        expected_lines = section_line._get_section_lines() + section_line
        self.assertEqual(
            len(templates[0].sale_order_template_line_ids),
            len(expected_lines),
            "Section template should have same number of lines as section",
        )

        # Modify and save again
        order.order_line[4].is_optional = True
        section_line.save_section_template()

        updated_templates = _get_templates()
        self.assertEqual(
            len(updated_templates),
            1,
            "Template should not be duplicated for same section in same order",
        )

        self.assertTrue(
            updated_templates[0].sale_order_template_line_ids[3].is_optional,
            "Template should reflect updated lines",
        )
