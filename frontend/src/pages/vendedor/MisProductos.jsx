import { inventario, actualizarProducto, eliminarProducto, normalizar, categoriasAPI, horario, fechaLocal, fotoComprimida } from "../../services/productosVendedor";
import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Camera,
  Plus,
  Pencil,
  Trash2,
  CheckCircle,
  Package,
  Clock,
  Pause,
  Play,
} from "lucide-react";

import "./MisProductos.css";

export default function MisProductos({ onBack, onPublish, token, business }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function refresh() {
    setLoading(true); setError("");
    try { setProducts(business?.id ? (await inventario(token,business.id)).map(normalizar) : []); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, [token,business?.id]);
  async function mutate(action) {
    if (lock.current) return false;
    lock.current = true; setBusy(true);
    try { await action(); await refresh(); return true; }
    catch (e) { alert(e.message); return false; }
    finally { lock.current=false; setBusy(false); }
  }
  const [productToDelete, setProductToDelete] = useState(null);
  const [deletedProduct, setDeletedProduct] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const requestRef = useRef(0);

  const closeCamera = () => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
    setCameraLoading(false);
    setCameraReady(false);
  };

  useEffect(() => {
    if (cameraOpen && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  useEffect(() => () => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const openCamera = async () => {
    if (!editingProduct || editingProduct.photos.length >= 3) return;
    if (cameraLoading || cameraOpen) return;
    const request = ++requestRef.current;
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Cámara no disponible en este contexto");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraReady(false);
      setCameraOpen(true);
    } catch (error) {
      if (request === requestRef.current) {
        alert("No se pudo abrir la cámara. Revisa los permisos o usa la galería.");
      }
    } finally {
      if (request === requestRef.current) setCameraLoading(false);
    }
  };

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight || !editingProduct) return;
    if (editingProduct.photos.length >= 3) return;
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo capturar la imagen");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL("image/jpeg", 0.8);
      setEditingProduct((prev) => prev && prev.photos.length < 3
        ? { ...prev, photos: [...prev.photos, photo] }
        : prev);
      closeCamera();
    } catch (error) {
      alert("No se pudo capturar la fotografía. Inténtalo nuevamente.");
    }
  };

  const cancelEdit = () => {
    closeCamera();
    setEditingProduct(null);
  };

  const deleteProduct = (id) => {
    setProductToDelete(products.find((product) => product.id === id) || null);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    if (await mutate(() => eliminarProducto(token, productToDelete.id))) {
      setDeletedProduct(productToDelete);
      setProductToDelete(null);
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

  const toggleStatus = async (id) => {
    const item = products.find(p => p.id === id);
    if (item) await mutate(() => actualizarProducto(token,id,{activo:item.status !== "Disponible"}));
  };

  const editProduct = (product) => {
    setEditingProduct({
      ...product,
      photos: [...(product.photos || [])],
    });
  };
  const addEditPhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    const productId = editingProduct.id;
    const available = 3 - editingProduct.photos.length;
    e.target.value = "";

    if (available <= 0) {
      alert("Solo puedes agregar 3 fotografías");
      return;
    }

    try {
    const images = await Promise.all(files.slice(0, available).map(fotoComprimida));

    setEditingProduct((prev) =>
      prev && prev.id === productId
        ? {
            ...prev,
            photos: [...prev.photos, ...images].slice(0, 3),
          }
        : prev,
    );

    } catch (error) {
      alert("No se pudieron cargar las fotografías.");
    }
  };
  const removeEditPhoto = (index) => {
    setEditingProduct((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const saveEdit = async () => {
    if (!editingProduct) return;

    const name = editingProduct.name.trim();
    const original = Number(editingProduct.original);
    const units = Number(editingProduct.units);
    const from = editingProduct.from || "";
    const until = editingProduct.until || "";

    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!validTime.test(from) || !validTime.test(until) || until <= from) {
      alert("Selecciona un horario válido. La hora final debe ser posterior a la inicial.");
      return;
    }

    if (
      !name ||
      !Number.isFinite(original) ||
      original <= 0 ||
      String(editingProduct.units).trim() === "" ||
      !Number.isInteger(units) ||
      units < 0
    ) {
      alert("Revisa los datos ingresados");
      return;
    }

    try {
      const tiempos = horario(editingProduct.fecha,from,until);
      if (await mutate(() => actualizarProducto(token, editingProduct.id, {nombre:name,categoria:categoriasAPI[editingProduct.category] || editingProduct.category,precio_original:original,stock:units,fotos:editingProduct.photos,...tiempos}))) cancelEdit();
    } catch(e) { alert(e.message); }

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

      {loading && <p role="status">Consultando productos…</p>}
      {error && <p role="alert">{error} <button onClick={refresh}>Reintentar</button></p>}
      {!loading && !error && products.length === 0 && (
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
              {product.fecha} · {product.from || "—"} - {product.until}
            </p>

            <span
              className={
                product.status === "Disponible" && product.units > 0
                  ? "mp-active"
                  : "mp-paused"
              }
            >
              {new Date(product.caduca_en) <= new Date() ? "Caducado" : product.units === 0 ? "Agotado" : product.status}
            </span>
          </div>

          <div className="mp-actions">
            <button type="button" onClick={() => editProduct(product)}>
              <Pencil size={17} />
              Editar
            </button>

            <button type="button" onClick={() => toggleStatus(product.id)} disabled={busy}>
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
          <div className="mp-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="mp-delete-title" aria-describedby="mp-delete-desc" onClick={(e) => e.stopPropagation()}>
            <div className="mp-delete-icon"><Trash2 size={32} /></div>
            <h2 id="mp-delete-title">¿Eliminar publicación?</h2>
            <p id="mp-delete-desc">¿Estás seguro de que deseas eliminar este producto?</p>
            <div className="mp-delete-detail">
              <strong>{productToDelete.name}</strong>
              <b>${Number(productToDelete.price).toFixed(2)}</b>
            </div>
            <p className="mp-delete-warning">Esta acción no se puede deshacer.</p>
            <button type="button" className="mp-confirm-delete" onClick={confirmDelete} disabled={busy}><Trash2 size={18} /> Eliminar publicación</button>
            <button type="button" className="mp-dismiss-delete" autoFocus onClick={() => setProductToDelete(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {deletedProduct && (
        <div className="mp-delete-overlay" onClick={() => setDeletedProduct(null)}>
          <div className="mp-delete-modal" role="dialog" aria-modal="true" aria-labelledby="mp-deleted-title" onClick={(e) => e.stopPropagation()}>
            <div className="mp-delete-icon mp-delete-success"><CheckCircle size={36} /></div>
            <h2 id="mp-deleted-title">¡Publicación eliminada!</h2>
            <p>Tu producto “{deletedProduct.name}” se ha eliminado correctamente de tu lista de publicaciones.</p>
            <button type="button" className="mp-close-success" autoFocus onClick={() => setDeletedProduct(null)}>Cerrar</button>
          </div>
        </div>
      )}
      {editingProduct && (
        <div className="mp-edit-overlay">
          <div className="mp-edit-modal">
            <h2>Editar producto</h2>
            <label>Fotografías del producto</label>

            <div className="mp-edit-photos">
              {editingProduct.photos.map((photo, index) => (
                <div className="mp-edit-photo" key={index}>
                  <img src={photo} alt={`Foto ${index + 1}`} />

                  <button
                    type="button"
                    className="mp-remove-photo"
                    onClick={() => removeEditPhoto(index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {editingProduct.photos.length < 3 && (
              <>
              <button
                type="button"
                className="mp-add"
                onClick={openCamera}
                disabled={cameraLoading || cameraOpen}
                style={{ marginBottom: 10 }}
              >
                <Camera size={18} />
                {cameraLoading ? "Abriendo cámara..." : "Tomar foto"}
              </button>
              <label className="mp-upload-photo">
                <Plus size={18} />
                Subir desde galería
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={addEditPhotos}
                  hidden
                />
              </label>
              </>
            )}

            <p className="mp-photo-count">
              {editingProduct.photos.length} de 3 fotografías
            </p>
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

            <p>El descuento se calcula automáticamente según la caducidad.</p>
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

            <label>Fecha de recogida<input type="date" min={fechaLocal()} value={editingProduct.fecha} onChange={e=>setEditingProduct(prev=>({...prev,fecha:e.target.value}))}/></label>
            <label htmlFor="mp-edit-from">Horario de recogida: desde</label>
            <input
              id="mp-edit-from"
              type="time"
              value={editingProduct.from || ""}
              onChange={(e) =>
                setEditingProduct((prev) => ({ ...prev, from: e.target.value }))
              }
            />

            <label htmlFor="mp-edit-until">Horario de recogida: hasta</label>
            <input
              id="mp-edit-until"
              type="time"
              value={editingProduct.until || ""}
              onChange={(e) =>
                setEditingProduct((prev) => ({ ...prev, until: e.target.value }))
              }
            />

            <button type="button" className="mp-save-edit" onClick={saveEdit} disabled={busy}>
              Guardar cambios
            </button>

            <button
              type="button"
              className="mp-cancel-edit"
              onClick={cancelEdit}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {cameraOpen && editingProduct && (
        <div className="camera-overlay" style={{ zIndex: 10000 }}>
          <div className="camera-modal" role="dialog" aria-modal="true" aria-label="Tomar fotografía">
            <h2>Tomar fotografía</h2>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-video"
              onCanPlay={() => setCameraReady(true)}
            />
            <button type="button" className="camera-capture" onClick={takePhoto} disabled={!cameraReady}>
              <Camera size={22} />
              Capturar foto
            </button>
            <button type="button" className="camera-cancel" onClick={closeCamera}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
