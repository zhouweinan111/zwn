"""add_user_id_indexes_and_fix_student_name_unique

Revision ID: 44a445741e51
Revises: 8b6b45c08ff8
Create Date: 2026-05-21 13:55:41.630130

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '44a445741e51'
down_revision: Union[str, Sequence[str], None] = '8b6b45c08ff8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    dialect = op.get_context().dialect.name

    # Fix Student.name unique constraint: global → per-user
    # Note: user_id indexes already exist from e11d6421bd57 migration
    if dialect == 'sqlite':
        # SQLite: recreate table to change unique constraint
        op.execute("""
            CREATE TABLE _students_new (
                id INTEGER NOT NULL,
                name VARCHAR(50) NOT NULL,
                gender VARCHAR(10),
                role VARCHAR(50),
                character_tags JSON,
                interests JSON,
                learning_profile JSON,
                social_tags JSON,
                behavior_notes TEXT,
                special_needs TEXT,
                created_at DATETIME,
                updated_at DATETIME,
                user_id UUID,
                PRIMARY KEY (id),
                UNIQUE (name, user_id),
                FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """)
        op.execute("""
            INSERT INTO _students_new
            SELECT id, name, gender, role, character_tags, interests,
                   learning_profile, social_tags, behavior_notes, special_needs,
                   created_at, updated_at, user_id
            FROM students
        """)
        op.execute("DROP TABLE students")
        op.execute("ALTER TABLE _students_new RENAME TO students")
        op.create_index('ix_students_user_id', 'students', ['user_id'])
    else:
        op.drop_constraint('students_name_key', 'students', type_='unique')
        op.create_unique_constraint('uq_students_name_user_id', 'students', ['name', 'user_id'])


def downgrade() -> None:
    """Downgrade schema."""
    dialect = op.get_context().dialect.name

    if dialect == 'sqlite':
        op.execute("""
            CREATE TABLE _students_old (
                id INTEGER NOT NULL,
                name VARCHAR(50) NOT NULL,
                gender VARCHAR(10),
                role VARCHAR(50),
                character_tags JSON,
                interests JSON,
                learning_profile JSON,
                social_tags JSON,
                behavior_notes TEXT,
                special_needs TEXT,
                created_at DATETIME,
                updated_at DATETIME,
                user_id UUID,
                PRIMARY KEY (id),
                UNIQUE (name),
                FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """)
        op.execute("""
            INSERT INTO _students_old
            SELECT id, name, gender, role, character_tags, interests,
                   learning_profile, social_tags, behavior_notes, special_needs,
                   created_at, updated_at, user_id
            FROM students
        """)
        op.execute("DROP TABLE students")
        op.execute("ALTER TABLE _students_old RENAME TO students")
        op.create_index('ix_students_user_id', 'students', ['user_id'])
    else:
        op.drop_constraint('uq_students_name_user_id', 'students', type_='unique')
        op.create_unique_constraint('students_name_key', 'students', ['name'])
