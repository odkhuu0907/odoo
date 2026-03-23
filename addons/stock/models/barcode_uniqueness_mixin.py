from odoo import api, models
from odoo.exceptions import ValidationError

BARCODE_CHECK_MAP = {
    'stock.location': {'field': 'barcode', 'label': 'Location'},
    'product.product': {'field': 'barcode', 'label': 'Product'},
    'product.uom': {'field': 'barcode', 'label': 'Packaging'},
    'stock.package.type': {'field': 'barcode', 'label': 'Package Type'},
    'stock.package': {'field': 'name', 'label': 'Package'},
    'stock.lot': {'field': 'name', 'label': 'Lot/Serial'},
    'stock.picking.type': {'field': 'barcode', 'label': 'operation type'},
}


class BarcodeUniquenessMixin(models.AbstractModel):
    _name = 'barcode.uniqueness.mixin'
    _description = 'Barcode Uniqueness Mixin'

    def _get_barcode_fname(self):
        """ Returns the name of the field containing the barcode to check for uniqueness. """
        return ['barcode']

    def _check_duplicated_barcodes(self, barcodes, models_to_skip=[]):
        """
        Ensure barcodes are not already used in other models.

        :param list barcodes: Barcodes to validate.
        :param list models_to_skip: Models to exclude from the check.
        :raises ValidationError: If a duplicate is found.
        """
        for model_name, config in BARCODE_CHECK_MAP.items():
            if self._name == model_name or model_name in models_to_skip:
                continue
            domain = [(config['field'], 'in', barcodes)]
            if self.env[model_name].search_count(domain, limit=1):
                raise ValidationError(self.env._("The barcode is already assigned to a %s.", config['label']))

    @api.constrains(lambda self: self._get_barcode_fname())
    def _check_barcode_uniqueness(self):
        field_name = self._get_barcode_fname()
        barcodes = [b for b in self.mapped(field_name[0]) if b]
        self._check_duplicated_barcodes(barcodes)
