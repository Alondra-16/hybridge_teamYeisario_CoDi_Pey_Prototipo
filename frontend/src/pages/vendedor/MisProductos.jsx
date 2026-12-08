import { useState } from "react";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Package,
  Clock,
  Pause,
  Play,
} from "lucide-react";

import "./MisProductos.css";

export default function MisProductos({ onBack, onPublish }) {
  const [products, setProducts] = useState(() => {
    return JSON.parse(localStorage.getItem("biteback_products") || "[]");
  });
  const [editingProduct, setEditingProduct] = useState(null);
  const saveProducts = (updated) => {
    try {
      localStorage.setItem("biteback_products", JSON.stringify(updated));
      setProducts(updated);
    } catch (error) {
      alert("No se pudieron guardar los cambios");
    }
  };

  const deleteProduct = (id) => {
    if (window.confirm("¿Deseas eliminar este producto?")) {
      saveProducts(products.filter((product) => product.id !== id));
    }
  };

  const toggleStatus = (id) => {
    saveProducts(
      products.map((product) =>
        product.id === id
          ? {
              ...product,
              status:
                product.status === "Disponible" ? "Pausado" : "Disponible",
            }
          : product,
      ),
    );
  };

  const editProduct = (product) => {
    setEditingProduct({ ...product });
  };

  const saveEdit = () => {
    if (!editingProduct) return;

    const name = editingProduct.name.trim();
    const original = Number(editingProduct.original);
    const price = Number(editingProduct.price);
    const units = Number(editingProduct.units);

    if (
      !name ||
      !Number.isFinite(original) ||
      original <= 0 ||
      !Number.isFinite(price) ||
      price <= 0 ||
      price > original ||
      String(editingProduct.units).trim() === "" ||
      !Number.isInteger(units) ||
      units < 0
    ) {
      alert("Revisa los datos ingresados");
      return;
    }

    saveProducts(
      products.map((item) =>
        item.id === editingProduct.id
          ? {
              ...item,
              ...editingProduct,
              name,
              original,
              price,
              units,
              discount: Math.round((1 - price / original) * 100),
            }
          : item,
      ),
    );

    setEditingProduct(null);
  };

  return (
    <div className="mp-container">
      <header className="mp-header">
        <button type="button" onClick={onBack}>
          <ArrowLeft size={22} />
        </button>

        <h2>Mis productos</h2>
      </header>

      <button className="mp-add" type="button" onClick={onPublish}>
        <Plus size={20} />
        Agregar producto
      </button>

      <p className="mp-count">{products.length} productos publicados</p>

      {products.length === 0 && (
        <div className="mp-empty">
          <Package size={48} />
          <h3>Aún no tienes productos</h3>
          <p>Publica tu primera oferta de comida.</p>
        </div>
      )}

      {products.map((product) => (
        <article className="mp-card" key={product.id}>
          {product.photos?.[0] && (
            <img
              className="mp-image"
              src={product.photos[0]}
              alt={product.name}
            />
          )}

          <div className="mp-info">
            <h3>{product.name}</h3>
            <p>{product.category}</p>

            <div className="mp-prices">
              <strong>${product.price.toFixed(2)}</strong>
              <del>${product.original.toFixed(2)}</del>
            </div>

            <p className="mp-discount">{product.discount}% de descuento</p>

            <p>
              <Package size={16} />
              {product.units} unidades disponibles
            </p>

            <p>
              <Clock size={16} />
              {product.from} - {product.until}
            </p>

            <span
              className={
                product.status === "Disponible" && product.units > 0
                  ? "mp-active"
                  : "mp-paused"
              }
            >
              {product.units === 0 ? "Agotado" : product.status}
            </span>
          </div>

          <div className="mp-actions">
            <button type="button" onClick={() => editProduct(product)}>
              <Pencil size={17} />
              Editar
            </button>

            <button type="button" onClick={() => toggleStatus(product.id)}>
              {product.status === "Disponible" ? (
                <Pause size={17} />
              ) : (
                <Play size={17} />
              )}

              {product.status === "Disponible" ? "Pausar" : "Activar"}
            </button>

            <button
              type="button"
              className="mp-delete"
              onClick={() => deleteProduct(product.id)}
            >
              <Trash2 size={17} />
              Eliminar
            </button>
          </div>
        </article>
      ))}
      {editingProduct && (
        <div className="mp-edit-overlay">
          <div className="mp-edit-modal">
            <h2>Editar producto</h2>

            <label>Nombre del producto</label>
            <input
              value={editingProduct.name}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  name: e.target.value,
                })
              }
            />

            <label>Categoría</label>
            <select
              value={editingProduct.category}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  category: e.target.value,
                })
              }
            >
              <option>Panadería</option>
              <option>Comida corrida</option>
              <option>Cafetería</option>
              <option>Postres</option>
              <option>Frescos</option>
            </select>

            <label>Precio original</label>
            <input
              type="number"
              value={editingProduct.original}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  original: e.target.value,
                })
              }
            />

            <label>Precio con descuento</label>
            <input
              type="number"
              value={editingProduct.price}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  price: e.target.value,
                })
              }
            />

            <label>Unidades disponibles</label>
            <input
              type="number"
              min="0"
              value={editingProduct.units}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  units: e.target.value,
                })
              }
            />

            <button type="button" className="mp-save-edit" onClick={saveEdit}>
              Guardar cambios
            </button>

            <button
              type="button"
              className="mp-cancel-edit"
              onClick={() => setEditingProduct(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
