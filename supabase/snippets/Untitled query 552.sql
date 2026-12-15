-- Ver productos activos antes de publicar
SELECT id, name, is_active, is_published 
FROM products 
WHERE is_active = true 
LIMIT 10;

-- Publicar los primeros 10 productos activos
UPDATE products 
SET is_published = true 
WHERE is_active = true 
AND id IN (
  SELECT id FROM products 
  WHERE is_active = true 
  LIMIT 10
);

-- Verificar después de publicar
SELECT id, name, is_active, is_published 
FROM products 
WHERE is_active = true 
LIMIT 10;