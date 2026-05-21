"""add_users_and_user_id

Revision ID: e11d6421bd57
Revises: 50138f997923
Create Date: 2026-05-18 10:43:18.293381

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e11d6421bd57'
down_revision: Union[str, Sequence[str], None] = '50138f997923'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create new tables
    op.create_table('sms_codes',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('phone', sa.String(length=11), nullable=False),
    sa.Column('code', sa.String(length=6), nullable=False),
    sa.Column('expires_at', sa.DateTime(), nullable=False),
    sa.Column('used', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_sms_codes_phone', 'sms_codes', ['phone'], unique=False)
    op.create_table('users',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('phone', sa.String(length=11), nullable=False),
    sa.Column('role', sa.String(length=16), nullable=False),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('last_login_at', sa.DateTime(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_users_phone'), 'users', ['phone'], unique=True)

    # Add user_id + FK to each existing table
    tables = [
        'activity_plans', 'class_info', 'comments_history', 'communication_log',
        'events', 'knowledge_entries', 'parents', 'semesters', 'students',
    ]
    for table in tables:
        op.add_column(table, sa.Column('user_id', sa.UUID(), nullable=True))
        op.create_foreign_key(
            f'fk_{table}_user_id', table, 'users',
            ['user_id'], ['id'], ondelete='CASCADE'
        )


def downgrade() -> None:
    """Downgrade schema."""
    tables = [
        'students', 'semesters', 'parents', 'knowledge_entries',
        'events', 'communication_log', 'comments_history', 'class_info',
        'activity_plans',
    ]
    for table in tables:
        op.drop_constraint(f'fk_{table}_user_id', table, type_='foreignkey')
        op.drop_column(table, 'user_id')

    op.drop_index(op.f('ix_users_phone'), table_name='users')
    op.drop_table('users')
    op.drop_index('ix_sms_codes_phone', table_name='sms_codes')
    op.drop_table('sms_codes')
