import { useState, useEffect } from "react";
import {
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle,
  Package,
  Clock,
  Pause,
  Play,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  obtenerInventarioEstablecimiento,
  actualizarProducto,
  eliminarProducto,
} from "../../services/productos";
import { obtenerMisEstablecimientos } from "../../services/establecimientos";

import "./MisProductos.css";

export default function MisProductos({ onBack, onPublish, establecimientoId: propEstId }) {
  const { token } = useAuth();
  const [products, setProducts] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deletedProduct, setDeletedProduct] = useState(null);

  const cargarInventario = async () => {
    if (!token) {
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      let idEst = propEstId;
      if (!idEst) {
        const negocios = await obtenerMisEstablecimientos(token);
        if (Array.isArray(negocios) && negocios.length > 0) {
          idEst = negocios[0].id;
        }
      }
      if (!idEst) {
        setProducts([]);
        return;
      }
      const filas = await obtenerInventarioEstablecimiento(idEst, token);
      const mapeados = (Array.isArray(filas) ? filas : []).map((p) => {
        const original = Number(p.precio_original || 0);
        const price = Number(p.precio_actual ?? original);
        const discount = Number(
          p.descuento_pct ?? (original > 0 ? Math.round((1 - price / original) * 100) : 0),
        );
        const horaCaduca = p.caduca_en
          ? new Date(p.caduca_en).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "21:00";
        return {
          id: p.id,
          name: p.nombre,
          category: p.categoria || "General",
          original,
          price,
          discount,
          units: Number(p.stock ?? 0),
          from: "Hoy",
          until: horaCaduca,
          photos: p.imagen_url ? [p.imagen_url] : [],
          status: p.activo ? "Disponible" : "Pausado",
        };
      });
      setProducts(mapeados);
    } catch (error) {
      console.error("Error cargando inventario:", error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarInventario();
  }, [token, propEstId]);

  const deleteProduct = (id) => {
    setProductToDelete(products.find((product) => product.id === id) || null);
  };

  const confirmDelete = async () => {
    if (!productToDelete || !token) return;
    try {
      await eliminarProducto(productToDelete.id, token);
      setProducts((prev) => prev.filter((p) => p.id !== productToDelete.id));
      setDeletedProduct(productToDelete);
      setProductToDelete(null);
    } catch (error) {
      alert(error.message || "No se pudo eliminar el producto.");
    }
  };

  useEffect(() => {
    if (!productToDelete && !deletedProduct) return;
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProductToDelete(null);
        setDeletedProduct(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [productToDelete, deletedProduct]);

  const toggleStatus = async (product) => {
    if (!token) return;
    const nuevoActivo = product.status !== "Disponible";
    try {
      await actualizarProducto(product.id, { activo: nuevoActivo }, token);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, status: nuevoActivo ? "Disponible" : "Pausado" }
            : item,
        ),
      );
    } catch (error) {
      alert(error.message || "No se pudo cambiar el estado del producto.");
    }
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

      <p className="mp-count">
        {cargando ? "Cargando inventario..." : `${products.length} productos publicados`}
      </p>

      {!cargando && products.length === 0 && (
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
            <button type="button" onClick={() => toggleStatus(product)}>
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

      {productToDelete && (
        <div className="mp-delete-overlay" onClick={() => setProductToDelete(null)}>
          <div
            className="mp-delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="mp-delete-title"
            aria-describedby="mp-delete-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mp-delete-icon">
              <Trash2 size={32} />
            </div>
            <h2 id="mp-delete-title">¿Eliminar publicación?</h2>
            <p id="mp-delete-desc">¿Estás seguro de que deseas eliminar este producto?</p>
            <div className="mp-delete-detail">
              <strong>{productToDelete.name}</strong>
              <b>${Number(productToDelete.price).toFixed(2)}</b>
            </div>
            <p className="mp-delete-warning">Esta acción no se puede deshacer.</p>
            <button type="button" className="mp-confirm-delete" onClick={confirmDelete}>
              <Trash2 size={18} /> Eliminar publicación
            </button>
            <button
              type="button"
              className="mp-dismiss-delete"
              autoFocus
              onClick={() => setProductToDelete(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {deletedProduct && (
        <div className="mp-delete-overlay" onClick={() => setDeletedProduct(null)}>
          <div
            className="mp-delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mp-deleted-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mp-delete-icon mp-delete-success">
              <CheckCircle size={36} />
            </div>
            <h2 id="mp-deleted-title">¡Publicación eliminada!</h2>
            <p>Tu producto “{deletedProduct.name}” se eliminó correctamente.</p>
            <button type="button" autoFocus onClick={() => setDeletedProduct(null)}>
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}