// App.js - CRUD Afiliados conectado al backend (server.js)
// Versión simplificada para entorno WEB (Expo Web / navegador)

// ------------------------------------------------------------
// IMPORTACIONES
// ------------------------------------------------------------
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";

// ------------------------------------------------------------
// CONFIGURACIÓN BASE_URL — SOLO PARA WEB
// ------------------------------------------------------------

// ✅ Como ejecutas desde el navegador, solo necesitas el backend local:
const BASE_URL = "http://localhost:3001/api/afiliados";

// ------------------------------------------------------------
// Función auxiliar para adaptar los datos del backend a la UI
// ------------------------------------------------------------
const mapFromRow = (r) => ({
  id: r.id,
  name: r.nombre ?? "",
  email: r.email ?? "",
  phone: r.telefono ?? "",
});

// ------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------
export default function App() {
  // Estados principales
  const [affiliates, setAffiliates] = useState([]); // lista de afiliados
  const [search, setSearch] = useState(""); // texto del buscador
  const [name, setName] = useState(""); // campo nombre
  const [email, setEmail] = useState(""); // campo email
  const [phone, setPhone] = useState(""); // campo teléfono
  const [editingId, setEditingId] = useState(null); // ID en modo edición
  const [loading, setLoading] = useState(false); // indicador de carga

  // ------------------------------------------------------------
  // Carga inicial de afiliados al montar el componente
  // ------------------------------------------------------------
  useEffect(() => {
    loadAffiliates();
  }, []);

  // ------------------------------------------------------------
  // GET: obtener todos los afiliados del backend
  // ------------------------------------------------------------
  const loadAffiliates = async () => {
    try {
      setLoading(true);
      const res = await fetch(BASE_URL);
      const json = await res.json();

      if (!json.ok) throw new Error(json.error || "Error al cargar datos");
      const rows = Array.isArray(json.data) ? json.data.map(mapFromRow) : [];
      setAffiliates(rows);
    } catch (err) {
      Alert.alert("Error cargando afiliados", err.message);
      console.error("❌ Error GET:", err);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------
  // Limpiar formulario y salir del modo edición
  // ------------------------------------------------------------
  const clearForm = () => {
    setName("");
    setEmail("");
    setPhone("");
    setEditingId(null);
  };

  // ------------------------------------------------------------
  // POST / PUT: guardar o actualizar afiliado
  // ------------------------------------------------------------
  const saveAffiliate = async () => {
    if (!name.trim() || !email.trim() || !phone.trim()) {
      Alert.alert("Campos requeridos", "Complete nombre, email y teléfono.");
      return;
    }

    try {
      setLoading(true);

      const body = {
        nombre: name.trim(),
        email: email.trim(),
        telefono: phone.trim(),
      };

      let res, json;

      // PUT → actualizar afiliado existente
      if (editingId !== null) {
        res = await fetch(`${BASE_URL}/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al actualizar");
        Alert.alert("Actualizado", "Afiliado actualizado correctamente.");
      }
      // POST → crear nuevo afiliado
      else {
        res = await fetch(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        json = await res.json();
        if (!json.ok) throw new Error(json.error || "Error al guardar");
        Alert.alert("Guardado", "Afiliado agregado correctamente.");
      }

      await loadAffiliates();
      clearForm();
    } catch (err) {
      Alert.alert("Error", err.message);
      console.error("❌ Error SAVE:", err);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------
  // Cargar datos en el formulario al editar
  // ------------------------------------------------------------
  const handleEdit = (item) => {
    setName(item.name);
    setEmail(item.email);
    setPhone(item.phone);
    setEditingId(item.id);
  };

  // ------------------------------------------------------------
  // DELETE: eliminar afiliado
  // ------------------------------------------------------------
  // Reemplaza tu handleDelete por esto (solo frontend)
  const handleDelete = (id) => {
    // Para web: usar window.confirm (diálogo nativo del navegador)
    if (Platform.OS === "web") {
      const ok = window.confirm(`¿Eliminar afiliado ID ${id}?`);
      if (!ok) return; // si el usuario cancela, no hacemos nada
    } else {
      // Para mobile: usar Alert nativo (expo)
      let confirmed = false;
      Alert.alert(
        "Confirmar eliminación",
        `¿Eliminar afiliado ID ${id}?`,
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Eliminar",
            style: "destructive",
            onPress: () => {
              confirmed = true;
              // llamamos a la función que realiza el DELETE
              doDelete(id);
            },
          },
        ],
        { cancelable: true }
      );
      // En mobile, doDelete será llamada desde el onPress anterior.
      return;
    }

    // En web llegamos aquí si el usuario confirmó
    doDelete(id);
  };

  // Función que realiza la petición DELETE con timeout, logs y manejo de errores
  const doDelete = async (id) => {
    const url = `${BASE_URL}/${id}`;
    console.log("➡️ Enviando DELETE a:", url);
    setLoading(true);

    // AbortController para timeout (10s)
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(url, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        mode: "cors", // explícito para navegadores
        credentials: "same-origin", // opcional: cambia según cómo manejes cookies/autenticación
        signal: controller.signal,
      });

      clearTimeout(timeout);

      // Leer texto primero para evitar errores si no viene JSON
      const text = await res.text();
      let json = {};
      try {
        json = text ? JSON.parse(text) : {};
      } catch (e) {
        console.warn("Respuesta DELETE no es JSON:", text);
      }

      console.log("⬅️ DELETE status:", res.status, "body:", json);

      if (!res.ok) {
        // Priorizar mensaje desde servidor; si no hay, usar status
        const msg =
          json.error || json.erro || json.message || `HTTP ${res.status}`;
        throw new Error(msg);
      }

      // Si servidor respondió ok:true
      if (json.ok === false) {
        throw new Error(json.error || json.erro || "Error al eliminar");
      }

      // Actualizar UI: recargar lista desde backend (sin recargar página)
      await loadAffiliates();
      if (editingId === id) clearForm();

      // Notificar usuario
      if (Platform.OS === "web") {
        window.alert(json.message || "Eliminado correctamente");
      } else {
        Alert.alert("Eliminado", json.message || "Eliminado correctamente");
      }
    } catch (err) {
      if (err.name === "AbortError") {
        Alert.alert("Error", "La petición se canceló por timeout.");
      } else {
        Alert.alert("Error eliminando", err.message || "Error desconocido");
      }
      console.error("DELETE error:", err);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------
  // Filtro de búsqueda local (por nombre, email o teléfono)
  // ------------------------------------------------------------
  const filtered = affiliates.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.phone.toLowerCase().includes(q)
    );
  });

  // ------------------------------------------------------------
  // INTERFAZ DE USUARIO
  // ------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.headerTitle}>CRUD Afiliados (Web)</Text>

          {/* Buscador */}
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre, email o teléfono"
            value={search}
            onChangeText={setSearch}
          />

          {/* Formulario */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              {editingId ? `Editar #${editingId}` : "Nuevo Afiliado"}
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Nombre"
              value={name}
              onChangeText={setName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Teléfono"
              value={phone}
              onChangeText={setPhone}
            />

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.saveButton, loading && { opacity: 0.5 }]}
                onPress={saveAffiliate}
                disabled={loading}
              >
                <Text style={styles.saveButtonText}>
                  {editingId ? "Guardar cambios" : "Guardar"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.clearButton}
                onPress={clearForm}
                disabled={loading}
              >
                <Text style={styles.clearButtonText}>Limpiar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Listado */}
          <Text style={styles.listTitle}>Listado</Text>

          {loading && <ActivityIndicator style={{ marginVertical: 8 }} />}

          {filtered.length === 0 && !loading ? (
            <Text style={{ textAlign: "center", color: "#666" }}>
              No se encontraron afiliados.
            </Text>
          ) : (
            filtered.map((item) => (
              <View style={styles.card} key={item.id}>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text>📧 {item.email}</Text>
                <Text>📞 {item.phone}</Text>

                <View style={styles.cardButtons}>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => handleEdit(item)}
                    disabled={loading}
                  >
                    <Text style={styles.editButtonText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(item.id)}
                    disabled={loading}
                  >
                    <Text style={styles.deleteButtonText}>Eliminar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ------------------------------------------------------------
// Estilos de la aplicación (igual diseño que usabas, comentados)
// ------------------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1, // ocupa toda la pantalla
    backgroundColor: "#f6f7fb", // color de fondo
  },
  content: {
    padding: 16, // espaciado interno
    paddingBottom: 30, // espaciado inferior extra
  },
  headerTitle: {
    fontSize: 22, // tamaño de la fuente
    fontWeight: "700", // negrita
    marginBottom: 12, // margen inferior
    color: "#111", // color del texto
  },
  searchInput: {
    backgroundColor: "#fff", // fondo blanco
    borderRadius: 8, // bordes redondeados
    paddingVertical: 10, // padding vertical
    paddingHorizontal: 12, // padding horizontal
    borderWidth: 1, // ancho de borde
    borderColor: "#e0e0e0", // color de borde
    marginBottom: 14, // margen inferior
  },
  formCard: {
    backgroundColor: "#fff", // tarjeta blanca
    borderRadius: 10, // bordes redondeados
    padding: 12, // padding interno
    marginBottom: 16, // margen inferior
    shadowColor: "#000", // sombra
    shadowOffset: { width: 0, height: 1 }, // offset sombra
    shadowOpacity: 0.06, // opacidad sombra
    shadowRadius: 4, // radio sombra
    elevation: 2, // elevación en Android
  },
  formTitle: {
    fontSize: 16, // tamaño texto
    fontWeight: "600", // semi-negrita
    marginBottom: 10, // margen inferior
    color: "#333", // color texto
  },
  input: {
    backgroundColor: "#fff", // fondo blanco
    borderRadius: 6, // bordes redondeados
    borderWidth: 1, // ancho de borde
    borderColor: "#e6e6e6", // color de borde
    paddingHorizontal: 10, // padding horizontal
    paddingVertical: 10, // padding vertical
    marginBottom: 10, // margen inferior entre inputs
  },
  buttonRow: {
    flexDirection: "row", // botones en fila
    justifyContent: "space-between", // espacio entre botones
    marginTop: 6, // margen superior
  },
  saveButton: {
    flex: 1, // ocupa el ancho disponible
    backgroundColor: "#2563eb", // azul
    paddingVertical: 12, // padding vertical
    borderRadius: 8, // bordes redondeados
    marginRight: 8, // separación con el otro botón
    alignItems: "center", // centra el texto
  },
  saveButtonText: {
    color: "#fff", // texto blanco
    fontWeight: "700", // negrita
  },
  clearButton: {
    width: 120, // ancho fijo
    backgroundColor: "#6c757d", // gris
    paddingVertical: 12, // padding vertical
    borderRadius: 8, // bordes redondeados
    alignItems: "center", // centra el texto
  },
  clearButtonText: {
    color: "#fff", // texto blanco
    fontWeight: "700", // negrita
  },
  listTitle: {
    fontSize: 16, // tamaño del título de la lista
    fontWeight: "700", // negrita
    marginBottom: 8, // margen inferior
    color: "#222", // color
  },
  emptyBox: {
    backgroundColor: "#fff", // caja blanca al no haber items
    padding: 14, // padding interno
    borderRadius: 8, // bordes redondeados
    alignItems: "center", // centrado del texto
    marginBottom: 10, // margen inferior
  },
  emptyText: {
    color: "#666", // texto gris
  },
  card: {
    backgroundColor: "#fff", // tarjeta
    borderRadius: 10, // bordes redondeados
    padding: 12, // padding
    marginBottom: 12, // separación entre cards
    shadowColor: "#000", // sombra
    shadowOffset: { width: 0, height: 1 }, // offset sombra
    shadowOpacity: 0.05, // opacidad
    shadowRadius: 3, // radio sombra
    elevation: 1, // elevación Android
  },
  cardName: {
    fontSize: 15, // tamaño
    fontWeight: "700", // negrita
    marginBottom: 6, // margen inferior
  },
  metaRow: {
    flexDirection: "row", // fila para icono + texto
    alignItems: "center", // centrado vertical
    marginBottom: 4, // margen inferior
  },
  metaText: {
    color: "#555", // color gris
    marginLeft: 6, // margen izquierdo si se usa icono
  },
  cardButtons: {
    flexDirection: "row", // botones en fila
    marginTop: 10, // margen superior
    justifyContent: "space-between", // organización entre botones
  },
  editButton: {
    flex: 1, // ocupa el espacio disponible
    backgroundColor: "#16a34a", // verde
    paddingVertical: 10, // padding vertical
    borderRadius: 8, // bordes redondeados
    marginRight: 8, // separación
    alignItems: "center", // centra texto
  },
  editButtonText: {
    color: "#fff", // texto blanco
    fontWeight: "700", // negrita
  },
  deleteButton: {
    width: 110, // ancho fijo
    backgroundColor: "#ef4444", // rojo
    paddingVertical: 10, // padding vertical
    borderRadius: 8, // bordes redondeados
    alignItems: "center", // centra texto
  },
  deleteButtonText: {
    color: "#fff", // texto blanco
    fontWeight: "700", // negrita
  },
  footerText: {
    textAlign: "center", // centrado
    marginTop: 12, // margen superior
    color: "#888", // gris claro
  },
});

/*import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text>Open up App.js to start working on your app!</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
*/
