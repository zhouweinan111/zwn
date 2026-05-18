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

    # Add user_id + FK to each existing table (SQLite requires batch mode + named constraints)
    with op.batch_alter_table('activity_plans') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_activity_plans_semester_id', ['semester_id'], unique=False)
        batch_op.create_foreign_key('fk_activity_plans_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('class_info') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_foreign_key('fk_class_info_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('comments_history') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_comments_history_semester_id', ['semester_id'], unique=False)
        batch_op.create_index('ix_comments_history_student_id', ['student_id'], unique=False)
        batch_op.create_foreign_key('fk_comments_history_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('communication_log') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_communication_log_parent_id', ['parent_id'], unique=False)
        batch_op.create_index('ix_communication_log_semester_id', ['semester_id'], unique=False)
        batch_op.create_index('ix_communication_log_student_id', ['student_id'], unique=False)
        batch_op.create_foreign_key('fk_communication_log_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('events') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_events_semester_id', ['semester_id'], unique=False)
        batch_op.create_index('ix_events_semester_nature', ['semester_id', 'event_nature'], unique=False)
        batch_op.create_index('ix_events_student_id', ['student_id'], unique=False)
        batch_op.create_foreign_key('fk_events_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('knowledge_entries') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_knowledge_entries_category', ['category'], unique=False)
        batch_op.create_foreign_key('fk_knowledge_entries_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('parents') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_index('ix_parents_student_id', ['student_id'], unique=False)
        batch_op.create_foreign_key('fk_parents_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('semesters') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_foreign_key('fk_semesters_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')

    with op.batch_alter_table('students') as batch_op:
        batch_op.add_column(sa.Column('user_id', sa.UUID(), nullable=True))
        batch_op.create_foreign_key('fk_students_user_id', 'users', ['user_id'], ['id'], ondelete='CASCADE')


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('students') as batch_op:
        batch_op.drop_constraint('fk_students_user_id', type_='foreignkey')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('semesters') as batch_op:
        batch_op.drop_constraint('fk_semesters_user_id', type_='foreignkey')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('parents') as batch_op:
        batch_op.drop_constraint('fk_parents_user_id', type_='foreignkey')
        batch_op.drop_index('ix_parents_student_id')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('knowledge_entries') as batch_op:
        batch_op.drop_constraint('fk_knowledge_entries_user_id', type_='foreignkey')
        batch_op.drop_index('ix_knowledge_entries_category')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('events') as batch_op:
        batch_op.drop_constraint('fk_events_user_id', type_='foreignkey')
        batch_op.drop_index('ix_events_student_id')
        batch_op.drop_index('ix_events_semester_nature')
        batch_op.drop_index('ix_events_semester_id')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('communication_log') as batch_op:
        batch_op.drop_constraint('fk_communication_log_user_id', type_='foreignkey')
        batch_op.drop_index('ix_communication_log_student_id')
        batch_op.drop_index('ix_communication_log_semester_id')
        batch_op.drop_index('ix_communication_log_parent_id')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('comments_history') as batch_op:
        batch_op.drop_constraint('fk_comments_history_user_id', type_='foreignkey')
        batch_op.drop_index('ix_comments_history_student_id')
        batch_op.drop_index('ix_comments_history_semester_id')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('class_info') as batch_op:
        batch_op.drop_constraint('fk_class_info_user_id', type_='foreignkey')
        batch_op.drop_column('user_id')

    with op.batch_alter_table('activity_plans') as batch_op:
        batch_op.drop_constraint('fk_activity_plans_user_id', type_='foreignkey')
        batch_op.drop_index('ix_activity_plans_semester_id')
        batch_op.drop_column('user_id')

    op.drop_index(op.f('ix_users_phone'), table_name='users')
    op.drop_table('users')
    op.drop_index('ix_sms_codes_phone', table_name='sms_codes')
    op.drop_table('sms_codes')
