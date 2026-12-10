const express = require('express');
const Joi = require('joi');
const swaggerUi = require('swagger-ui-express');
const db = require('./db');

const app = express();
const PORT = 3000;

app.use(express.json());

// Спецификация Swagger
const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Product Catalog API',
    version: '1.0.0',
    description: 'REST API каталога товаров на Express + SQLite'
  },
  servers: [{ url: `http://localhost:${PORT}` }],
  components: {
    schemas: {
      ProductInput: {
        type: 'object',
        required: ['name', 'price'],
        properties: {
          name: { type: 'string', example: 'Ноутбук' },
          price: { type: 'number', example: 75000 },
          category: { type: 'string', example: 'Электроника' },
          description: { type: 'string', example: 'Мощный рабочий ноутбук' }
        }
      }
    }
  },
  paths: {
    '/products': {
      get: {
        summary: 'Получить список всех товаров',
        responses: {
          200: { description: 'Список товаров из базы' }
        }
      },
      post: {
        summary: 'Добавить новый товар',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ProductInput' }
            }
          }
        },
        responses: {
          201: { description: 'Товар успешно создан' },
          400: { description: 'Ошибка валидации данных' }
        }
      }
    },
    '/products/{id}': {
      get: {
        summary: 'Получить товар по ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }
        ],
        responses: {
          200: { description: 'Данные товара' },
          404: { description: 'Товар не найден' }
        }
      },
      put: {
        summary: 'Обновить товар по ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ProductInput' }
            }
          }
        },
        responses: {
          200: { description: 'Товар обновлен' },
          404: { description: 'Товар не найден' }
        }
      },
      delete: {
        summary: 'Удалить товар по ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }
        ],
        responses: {
          200: { description: 'Товар удален' },
          404: { description: 'Товар не найден' }
        }
      }
    }
  }
};

// Подключение интерфейса Swagger по адресу /api-docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Валидация Joi
const productSchema = Joi.object({
  name: Joi.string().min(2).required(),
  price: Joi.number().positive().required(),
  category: Joi.string().allow('', null),
  description: Joi.string().allow('', null)
});

// Получить все товары
app.get('/products', (req, res) => {
  const products = db.prepare('SELECT * FROM products').all();
  res.json(products);
});

// Получить один товар по ID
app.get('/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Товар не найден' });
  res.json(product);
});

// Добавить товар
app.post('/products', (req, res) => {
  const { error, value } = productSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const { name, price, category, description } = value;
  const info = db
    .prepare('INSERT INTO products (name, price, category, description) VALUES (?, ?, ?, ?)')
    .run(name, price, category || null, description || null);

  res.status(201).json({
    id: info.lastInsertRowid,
    name,
    price,
    category: category || null,
    description: description || null
  });
});

// Обновить товар
app.put('/products/:id', (req, res) => {
  const { error, value } = productSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const { name, price, category, description } = value;
  const info = db
    .prepare('UPDATE products SET name = ?, price = ?, category = ?, description = ? WHERE id = ?')
    .run(name, price, category || null, description || null, req.params.id);

  if (info.changes === 0) return res.status(404).json({ error: 'Товар не найден' });
  res.json({ id: Number(req.params.id), name, price, category, description });
});

// Удалить товар
app.delete('/products/:id', (req, res) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Товар не найден' });
  res.json({ message: 'Товар удален' });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
  console.log(`Swagger документация: http://localhost:${PORT}/api-docs`);
});
