from unittest.mock import patch

from odoo.tests import TransactionCase, tagged


# Test isn't primordial and takes a bit of time (+-1.5s)
# Can be launch manually with a prefix `populate` test tag,
# e.g. `populate.test_all_sample_blueprints`
@tagged('-standard', 'populate')
class TestSampleBlueprints(TransactionCase):
    """Run one session per blueprint defined in the test_populate module."""

    def test_all_sample_blueprints(self):
        blueprints = self.env['populate.blueprint'].search([
            ('id', 'in', self.env['ir.model.data'].search([
                ('module', '=', 'test_populate'),
                ('model', '=', 'populate.blueprint'),
            ]).mapped('res_id')),
        ])

        self.assertTrue(blueprints, "No sample blueprints found for module 'test_populate'.")

        for blueprint in blueprints:
            with self.subTest(blueprint=blueprint.name):
                with patch.object(self.env.cr, 'commit', lambda: None):
                    session = self.env['populate.session'].create({
                        'blueprint_id': blueprint.id,
                    })
                    session.start()

                self.assertTrue(
                    session.is_done,
                    msg=f"Session for '{blueprint.name}' did not complete.",
                )
