// App.js - CRUD Global Dinámico (con botón para mostrar/ocultar formulario)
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
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";

const API_BASE = "http://localhost:3001/api"; // ⚠️ Cambia localhost por tu IP local si usas Expo Go

export default function App() {
  const [tables, setTables] = useState([]);
  const [activeTable, setActiveTable] = useState(null);
  const [structure, setStructure] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false); // 👈 NUEVO estado para mostrar/ocultar formulario

  // ------------------------- EFECTOS -------------------------
  useEffect(() => {
    loadTables();
  }, []);

  useEffect(() => {
    if (activeTable) {
      loadStructure(activeTable);
      loadRows(activeTable);
    } else {
      setStructure([]);
      setRows([]);
      setForm({});
      setEditingId(null);
      setShowForm(false);
    }
  }, [activeTable]);

  // ------------------------- FUNCIONES -------------------------
  const loadTables = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/tables`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error al cargar tablas");
      setTables(json.data || []);
      if ((json.data || []).length > 0) setActiveTable(json.data[0]);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const normalizeStructure = (raw) =>
    raw.map((c) => {
      const Field = c.Field || c.name || "";
      const Type = (c.Type || c.type || "").toLowerCase();
      let inputType = "text";
      if (Type.includes("date")) inputType = "date";
      else if (Type.includes("json")) inputType = "json";
      else if (Type.includes("int") || Type.includes("decimal"))
        inputType = "number";
      else if (Type.includes("text")) inputType = "textarea";
      return { Field, Type, inputType };
    });

  const loadStructure = async (table) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/${table}/structure`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error cargando estructura");

      let cols = normalizeStructure(json.data || []);
      const ignore = [
        "id",
        "created_at",
        "updated_at",
        "creado_en",
        "create_en",
        "fecha_creacion",
        "fecha_registro",
      ];

      cols = cols.filter(
        (c) =>
          c.Field &&
          !c.Field.toLowerCase().startsWith("id") &&
          !ignore.includes(c.Field.toLowerCase())
      );

      setStructure(cols);

      const init = {};
      cols.forEach((c) => (init[c.Field] = ""));
      setForm(init);
      setEditingId(null);
    } catch (err) {
      Alert.alert("Error estructura", err.message);
      setStructure([]);
      setForm({});
    } finally {
      setLoading(false);
    }
  };

  const loadRows = async (table) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/${table}`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setRows(json.data || []);
    } catch (err) {
      Alert.alert("Error datos", err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const clearForm = () => {
    const empty = {};
    structure.forEach((c) => (empty[c.Field] = ""));
    setForm(empty);
    setEditingId(null);
    setShowForm(false); // 👈 Cerrar formulario al limpiar
  };

  const saveRecord = async () => {
    try {
      setLoading(true);
      const url = editingId
        ? `${API_BASE}/${activeTable}/${editingId}`
        : `${API_BASE}/${activeTable}`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error al guardar");

      Alert.alert(
        "Éxito",
        editingId ? "Registro actualizado" : "Registro guardado"
      );
      clearForm();
      loadRows(activeTable);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (row) => {
    const f = {};
    structure.forEach((c) => (f[c.Field] = row[c.Field] ?? ""));
    const idVal =
      row.id ??
      row.id_ ??
      row[Object.keys(row).find((k) => k.toLowerCase().startsWith("id"))];
    setEditingId(idVal ?? null);
    setForm(f);
    setShowForm(true); // 👈 Mostrar formulario al editar
  };

  const handleDelete = async (id) => {
    if (!id) return;
    const confirm =
      Platform.OS === "web" ? window.confirm("¿Eliminar este registro?") : true;
    if (!confirm) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/${activeTable}/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      loadRows(activeTable);
      if (editingId === id) clearForm();
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------- FORMULARIO -------------------------
  const openDatePicker = (field) => {
    DateTimePickerAndroid.open({
      mode: "date",
      value: form[field] ? new Date(form[field]) : new Date(),
      onChange: (event, date) => {
        if (date) handleChange(field, date.toISOString().split("T")[0]);
      },
    });
  };

  const renderInput = (col) => {
    const key = col.Field;
    const type = col.inputType;

    if (type === "json") {
      return (
        <TextInput
          key={key}
          style={[styles.input, styles.textarea]}
          placeholder={`${key} (JSON)`}
          value={form[key]}
          onChangeText={(t) => handleChange(key, t)}
          multiline
        />
      );
    }

    if (type === "date") {
      return (
        <TouchableOpacity
          key={key}
          style={[styles.input, styles.dateInput]}
          onPress={() => openDatePicker(key)}
        >
          <Text style={{ color: form[key] ? "#111" : "#888" }}>
            {form[key] || `Seleccionar ${key}`}
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <TextInput
        key={key}
        style={styles.input}
        placeholder={key}
        keyboardType={type === "number" ? "numeric" : "default"}
        value={String(form[key] || "")}
        onChangeText={(t) => handleChange(key, t)}
      />
    );
  };

  // ------------------------- RENDER -------------------------
  const filteredRows = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(r).some((v) =>
      String(v ?? "")
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.header}
      >
        {tables.map((t) => (
          <TouchableOpacity
            key={t}
            style={[
              styles.tabButton,
              activeTable === t && styles.tabButtonActive,
            ]}
            onPress={() => {
              setActiveTable(t);
              clearForm();
            }}
          >
            <Text
              style={[
                styles.tabText,
                activeTable === t && styles.tabTextActive,
              ]}
            >
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>
            CRUD Global — Tabla: {activeTable || "Selecciona una tabla"}
          </Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar registros..."
            value={search}
            onChangeText={setSearch}
          />

          {/* 👇 NUEVO BOTÓN PARA MOSTRAR FORMULARIO */}
          {!showForm && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowForm(true)}
            >
              <Text style={styles.addButtonText}>Agregar nuevo registro</Text>
            </TouchableOpacity>
          )}

          {/* FORMULARIO */}
          {showForm && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>
                {editingId ? `Editar #${editingId}` : "Nuevo Registro"}
              </Text>
              {structure.length === 0 ? (
                <Text style={{ color: "#777" }}>Sin campos disponibles.</Text>
              ) : (
                structure.map((col) => renderInput(col))
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.saveButton, loading && { opacity: 0.6 }]}
                  onPress={saveRecord}
                  disabled={loading}
                >
                  <Text style={styles.saveText}>
                    {editingId ? "Actualizar" : "Guardar"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={clearForm}
                >
                  <Text style={styles.clearText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <Text style={styles.listTitle}>Registros</Text>
          {loading && <ActivityIndicator />}
          {!loading && filteredRows.length === 0 && (
            <Text style={{ textAlign: "center", color: "#888" }}>
              No hay registros.
            </Text>
          )}
          {filteredRows.map((r, idx) => {
            const idKey =
              Object.keys(r).find((k) => k.toLowerCase() === "id") ??
              Object.keys(r).find((k) => k.toLowerCase().startsWith("id"));
            const idVal = idKey ? r[idKey] : null;
            return (
              <View key={idx} style={styles.card}>
                {Object.entries(r).map(([k, v]) => (
                  <Text key={k}>
                    <Text style={{ fontWeight: "bold" }}>{k}:</Text>{" "}
                    {String(v ?? "")}
                  </Text>
                ))}
                <View style={styles.cardButtons}>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => handleEdit(r)}
                  >
                    <Text style={styles.editText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(idVal)}
                  >
                    <Text style={styles.deleteText}>Eliminar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ------------------------- ESTILOS -------------------------
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f8fa" },
  header: { backgroundColor: "#fff", paddingVertical: 6 },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#e5e7eb",
    borderRadius: 8,
    marginHorizontal: 4,
  },
  tabButtonActive: { backgroundColor: "#2563eb" },
  tabText: { color: "#111", fontWeight: "600" },
  tabTextActive: { color: "#fff" },
  content: { padding: 16, alignItems: "center" },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
    textAlign: "center",
  },
  searchInput: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    width: "100%",
    marginBottom: 14,
  },
  addButton: {
    backgroundColor: "#10b981",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  addButtonText: { color: "#fff", fontWeight: "700", textAlign: "center" },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    width: "100%",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 3,
    marginBottom: 16,
  },
  formTitle: { fontWeight: "700", marginBottom: 10, fontSize: 16 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  textarea: { height: 80, textAlignVertical: "top" },
  dateInput: { backgroundColor: "#fff", justifyContent: "center" },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  saveButton: {
    flex: 1,
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginRight: 6,
  },
  saveText: { color: "#fff", fontWeight: "700" },
  clearButton: {
    width: 110,
    backgroundColor: "#6b7280",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  clearText: { color: "#fff", fontWeight: "700" },
  listTitle: {
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 10,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    width: "100%",
  },
  cardButtons: {
    flexDirection: "row",
    marginTop: 8,
    justifyContent: "space-between",
  },
  editButton: {
    flex: 1,
    backgroundColor: "#22c55e",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    marginRight: 8,
  },
  deleteButton: {
    width: 110,
    backgroundColor: "#ef4444",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  editText: { color: "#fff", fontWeight: "700" },
  deleteText: { color: "#fff", fontWeight: "700" },
});
