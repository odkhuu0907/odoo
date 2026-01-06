from ast import literal_eval

from odoo import Command
from odoo.fields import Domain

from .generator import ComodelGenerator


class RelationOne(ComodelGenerator):
    """Pick a random existing record ID from the comodel for Many2one fields."""
    name = 'relation.one'
    allowed_fields_type = ['many2one', 'virtual']

    def __init__(
        self,
        domain: Domain | None = None,
        comodel_name: str | None = None,
        **kwargs,
    ):
        super().__init__(**kwargs)

        if self.field.type == 'virtual' and not comodel_name:
            raise ValueError(self.env._("'comodel_name' needs to be provided for virtual fields."))

        comodel_name = self.field.comodel_name or comodel_name

        if comodel_name not in self.env:
            raise ValueError(self.env._(
                "'%(comodel_name)s' isn't a valid model name.",
                comodel_name=comodel_name,
            ))

        if domain is None:
            domain = []

        self.comodel_ids = self._get_comodel_ids(comodel_name, domain)

    def _next(self, known_vals):
        if not self.comodel_ids:
            return False

        return self.distribution.choice(self.comodel_ids)

    @classmethod
    def get_kwargs(cls, attrs):
        kwargs = super().get_kwargs(attrs)

        if 'domain' in attrs:
            kwargs['domain'] = literal_eval(attrs['domain'])

        if 'comodel_name' in attrs:
            kwargs['comodel_name'] = attrs['comodel_name']

        return kwargs


class RelationMany(RelationOne):
    """Set a fixed ``count`` of random comodel records for X2many fields."""
    name = 'relation.many'
    allowed_fields_type = ['one2many', 'many2many', 'virtual']

    def __init__(self, count: int, std: int = 0, **kwargs):
        super().__init__(**kwargs)
        if self.unique:
            # It makes little sense to have a unique constraint on a X2many field
            raise ValueError(self.env._("Unique cannot be used with the '%s' generator.", self.name))

        assert count >= 0 and std >= 0
        self.count = count
        self.std = std

    def _next(self, known_vals):
        if not self.comodel_ids or not self.count > 0:
            return False

        sample_count = (
            # Make sure we have at least 1, e.g., a SO w/o SOL doesn't make sense.
            max(1, round(self.rng.gauss(self.count, self.std)))
            if self.std
            else self.count
        )

        # Don't crash if count > len, just cap it.
        sample_count = min(sample_count, len(self.comodel_ids))

        sampled_ids = self.distribution.pick(self.comodel_ids, sample_count)

        return [Command.set(sampled_ids)]

    @classmethod
    def get_kwargs(cls, attrs):
        kwargs = super().get_kwargs(attrs)
        kwargs.update(**{k: int(v) for k, v in attrs.items() if k in ('count', 'std')})
        return kwargs
