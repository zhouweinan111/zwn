"""add_hashed_password_to_users

Revision ID: 8b6b45c08ff8
Revises: e11d6421bd57
Create Date: 2026-05-18 12:42:33.924917

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8b6b45c08ff8'
down_revision: Union[str, Sequence[str], None] = 'e11d6421bd57'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('hashed_password', sa.String(length=128), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('hashed_password')
