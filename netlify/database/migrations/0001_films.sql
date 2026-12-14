CREATE TABLE films (
 id uuid PRIMARY KEY,
 film jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
