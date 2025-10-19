// ------------------------------------------------------------
// App.js - Sistema de Gestión Hotelera (FECHAS AUTOMÁTICAS)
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
  Modal,
} from "react-native";

const API_BASE = "http://localhost:3001/api";

export default function App() {
  const [tables, setTables] = useState([]);
  const [activeTable, setActiveTable] = useState(null);
  const [structure, setStructure] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [habitacionesDisponibles, setHabitacionesDisponibles] = useState([]);
  const [showHabitacionesModal, setShowHabitacionesModal] = useState(false);
  const [filtros, setFiltros] = useState({
    fecha_inicio: "",
    fecha_fin: "",
    capacidad: "",
    tipo: "",
  });
  const [habitacionSeleccionada, setHabitacionSeleccionada] = useState(null);

  useEffect(() => {
    loadTables();
    loadHabitacionesDisponibles();
  }, []);

  useEffect(() => {
    if (activeTable) {
      loadStructure(activeTable);
      loadRows(activeTable);

      if (activeTable === "reservas") {
        loadReservasDetalles();
      }
    } else {
      setStructure([]);
      setRows([]);
      setForm({});
      setEditingId(null);
      setShowForm(false);
    }
  }, [activeTable]);

  // 🔹 FUNCIÓN PARA OBTENER FECHAS POR DEFECTO
  const getFechasPorDefecto = () => {
    const hoy = new Date();
    const checkIn = hoy.toISOString().split("T")[0];

    const checkOut = new Date(hoy);
    checkOut.setDate(hoy.getDate() + 7); // 7 días después
    const checkOutStr = checkOut.toISOString().split("T")[0];

    return { checkIn, checkOut: checkOutStr };
  };

  // ------------------------- FUNCIONES PRINCIPALES -------------------------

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

  const loadHabitacionesDisponibles = async (filtros = {}) => {
    try {
      const params = new URLSearchParams();
      if (filtros.fecha_inicio)
        params.append("fecha_inicio", filtros.fecha_inicio);
      if (filtros.fecha_fin) params.append("fecha_fin", filtros.fecha_fin);
      if (filtros.capacidad) params.append("capacidad", filtros.capacidad);
      if (filtros.tipo) params.append("tipo", filtros.tipo);

      const res = await fetch(`${API_BASE}/habitaciones/disponibles?${params}`);
      const json = await res.json();
      if (!json.ok)
        throw new Error(
          json.error || "Error cargando habitaciones disponibles"
        );
      setHabitacionesDisponibles(json.data || []);
    } catch (err) {
      console.error("Error habitaciones disponibles:", err.message);
      setHabitacionesDisponibles([]);
    }
  };

  const loadReservasDetalles = async () => {
    try {
      const res = await fetch(`${API_BASE}/reservas/detalles`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error cargando reservas");
      setRows(json.data || []);
    } catch (err) {
      Alert.alert("Error", err.message);
      setRows([]);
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

      // 🔹 ESTABLECER FECHAS POR DEFECTO PARA RESERVAS
      const init = {};
      cols.forEach((c) => (init[c.Field] = ""));

      if (table === "reservas") {
        const fechas = getFechasPorDefecto();
        init.check_in = fechas.checkIn;
        init.check_out = fechas.checkOut;
        init.estado = "Pendiente";
      }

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
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Función para calcular total estimado
  const calcularTotal = (check_in, check_out, precio_noche) => {
    if (!check_in || !check_out) return 0;
    const fechaInicio = new Date(check_in);
    const fechaFin = new Date(check_out);
    const diferenciaMs = fechaFin - fechaInicio;
    const noches = Math.ceil(diferenciaMs / (1000 * 60 * 60 * 24));
    return noches > 0 ? noches * precio_noche : precio_noche;
  };

  const clearForm = () => {
    const empty = {};
    structure.forEach((c) => (empty[c.Field] = ""));

    // 🔹 MANTENER FECHAS POR DEFECTO AL LIMPIAR FORMULARIO
    if (activeTable === "reservas") {
      const fechas = getFechasPorDefecto();
      empty.check_in = fechas.checkIn;
      empty.check_out = fechas.checkOut;
      empty.estado = "Pendiente";
    }

    setForm(empty);
    setEditingId(null);
    setShowForm(false);
    setShowHabitacionesModal(false);
    setHabitacionSeleccionada(null);
  };

  const saveRecord = async () => {
    try {
      setLoading(true);

      // Validaciones específicas para reservas
      if (activeTable === "reservas") {
        if (
          !form.habitacion_id ||
          !form.check_in ||
          !form.check_out ||
          !form.huesped_nombre
        ) {
          throw new Error(
            "Faltan campos obligatorios: habitación, fechas y nombre del huésped"
          );
        }

        // Validar formato de fecha (YYYY-MM-DD)
        const fechaRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (
          !fechaRegex.test(form.check_in) ||
          !fechaRegex.test(form.check_out)
        ) {
          throw new Error(
            "El formato de fecha debe ser YYYY-MM-DD (ej: 2024-01-15)"
          );
        }

        if (new Date(form.check_out) <= new Date(form.check_in)) {
          throw new Error(
            "La fecha de salida debe ser posterior a la de entrada"
          );
        }
      }

      const url = editingId
        ? `${API_BASE}/${activeTable}/${editingId}`
        : `${API_BASE}/${activeTable}`;
      const method = editingId ? "PUT" : "POST";

      // Para reservas, no enviar el campo total (el backend lo calcula)
      const dataToSend = { ...form };
      if (activeTable === "reservas") {
        delete dataToSend.total;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToSend),
      });

      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error al guardar");

      Alert.alert(
        "Éxito",
        editingId ? "Registro actualizado" : "Registro guardado"
      );

      clearForm();

      // Recargar datos según la tabla
      if (activeTable === "reservas") {
        loadReservasDetalles();
        loadHabitacionesDisponibles();
      } else {
        loadRows(activeTable);
      }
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
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!id) return;

    Alert.alert(
      "Confirmar eliminación",
      "¿Estás seguro de que quieres eliminar este registro?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true);
              const res = await fetch(`${API_BASE}/${activeTable}/${id}`, {
                method: "DELETE",
              });
              const json = await res.json();
              if (!json.ok) throw new Error(json.error);

              if (activeTable === "reservas") {
                loadReservasDetalles();
                loadHabitacionesDisponibles();
              } else {
                loadRows(activeTable);
              }

              if (editingId === id) clearForm();
            } catch (err) {
              Alert.alert("Error", err.message);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // ------------------------- FUNCIONES ESPECÍFICAS DEL HOTEL -------------------------

  const selectHabitacion = (habitacion) => {
    const newForm = {
      ...form,
      habitacion_id: habitacion.id,
      estado: "Pendiente",
    };
    setForm(newForm);
    setHabitacionSeleccionada(habitacion);
    setShowHabitacionesModal(false);
  };

  const handleCheckIn = async (reservaId) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/reservas/${reservaId}/checkin`, {
        method: "PUT",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error en check-in");

      Alert.alert("Éxito", "Check-in realizado correctamente");
      loadReservasDetalles();
      loadHabitacionesDisponibles();
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOut = async (reservaId) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/reservas/${reservaId}/checkout`, {
        method: "PUT",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error en check-out");

      Alert.alert("Éxito", "Check-out realizado correctamente");
      loadReservasDetalles();
      loadHabitacionesDisponibles();
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLiberarHabitacion = async (habitacionId) => {
    try {
      const res = await fetch(
        `${API_BASE}/habitaciones/${habitacionId}/liberar`,
        {
          method: "PUT",
        }
      );
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Error liberando habitación");

      Alert.alert("Éxito", "Habitación liberada y disponible");
      loadHabitacionesDisponibles();
      if (activeTable === "habitaciones") loadRows("habitaciones");
    } catch (err) {
      Alert.alert("Error", err.message);
    }
  };

  const aplicarFiltros = () => {
    loadHabitacionesDisponibles(filtros);
  };

  const renderInput = (col) => {
    const key = col.Field;
    const type = col.inputType;
    const value = form[key] || "";

    // Campo especial: habitacion_id para reservas
    if (key === "habitacion_id" && activeTable === "reservas" && !editingId) {
      return (
        <TouchableOpacity
          key={key}
          style={[styles.input, styles.selectInput]}
          onPress={() => setShowHabitacionesModal(true)}
        >
          <Text style={{ color: value ? "#111" : "#888" }}>
            {value
              ? `Habitación #${value} seleccionada`
              : "👉 Toca aquí para seleccionar habitación"}
          </Text>
        </TouchableOpacity>
      );
    }

    // Campos de fecha para reservas - YA VIENEN PRELLENADOS
    if (
      (key === "check_in" || key === "check_out") &&
      activeTable === "reservas"
    ) {
      return (
        <View key={key}>
          <Text style={styles.label}>{key}:</Text>
          <TextInput
            style={styles.input}
            placeholder={`${key} (YYYY-MM-DD)`}
            value={value}
            onChangeText={(t) => handleChange(key, t)}
          />
          <Text style={styles.dateHelp}>
            {key === "check_in"
              ? "Fecha de entrada"
              : "Fecha de salida (7 días por defecto)"}
          </Text>
        </View>
      );
    }

    // Campo estado para reservas - YA VIENE PRELLENADO
    if (key === "estado" && activeTable === "reservas") {
      return (
        <View key={key}>
          <Text style={styles.label}>{key}:</Text>
          <TextInput
            style={styles.input}
            placeholder="Estado de la reserva"
            value={value}
            onChangeText={(t) => handleChange(key, t)}
          />
          <Text style={styles.helpText}>
            Estado automáticamente establecido como "Pendiente"
          </Text>
        </View>
      );
    }

    if (type === "json") {
      return (
        <TextInput
          key={key}
          style={[styles.input, styles.textarea]}
          placeholder={`${key} (JSON)`}
          value={value}
          onChangeText={(t) => handleChange(key, t)}
          multiline
        />
      );
    }

    // Campos de fecha normales
    if (type === "date") {
      return (
        <TextInput
          key={key}
          style={styles.input}
          placeholder={`${key} (YYYY-MM-DD)`}
          value={value}
          onChangeText={(t) => handleChange(key, t)}
        />
      );
    }

    return (
      <TextInput
        key={key}
        style={styles.input}
        placeholder={key}
        keyboardType={type === "number" ? "numeric" : "default"}
        value={String(value)}
        onChangeText={(t) => handleChange(key, t)}
      />
    );
  };

  const getEstadoColor = (estado) => {
    switch (estado?.toLowerCase()) {
      case "disponible":
        return "#10b981";
      case "ocupada":
        return "#ef4444";
      case "mantenimiento":
        return "#f59e0b";
      case "activa":
        return "#3b82f6";
      case "completada":
        return "#6b7280";
      case "pendiente":
        return "#f59e0b";
      default:
        return "#6b7280";
    }
  };

  const filteredRows = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(r).some((v) =>
      String(v ?? "")
        .toLowerCase()
        .includes(q)
    );
  });

  // Calcular información de la reserva (solo para mostrar)
  const getReservaInfo = () => {
    if (activeTable !== "reservas") return null;

    const info = [];

    if (form.habitacion_id) {
      info.push(`✅ Habitación seleccionada: #${form.habitacion_id}`);
    } else {
      info.push(`❌ Aún no has seleccionado una habitación`);
    }

    if (habitacionSeleccionada) {
      info.push(`🏨 Tipo: ${habitacionSeleccionada.tipo}`);
      info.push(`👥 Capacidad: ${habitacionSeleccionada.capacidad} personas`);
      info.push(`💰 Precio por noche: $${habitacionSeleccionada.precio_noche}`);
    }

    if (form.check_in && form.check_out) {
      const noches = Math.ceil(
        (new Date(form.check_out) - new Date(form.check_in)) /
          (1000 * 60 * 60 * 24)
      );
      info.push(`📅 Check-in: ${form.check_in}`);
      info.push(`📅 Check-out: ${form.check_out}`);
      info.push(`🌙 Noches de estadía: ${noches}`);

      if (habitacionSeleccionada) {
        const totalEstimado = calcularTotal(
          form.check_in,
          form.check_out,
          habitacionSeleccionada.precio_noche
        );
        info.push(`💵 Total estimado: $${totalEstimado.toFixed(2)}`);
        info.push(`📝 Estado: ${form.estado || "Pendiente"}`);
      }
    }

    return info;
  };

  const reservaInfo = getReservaInfo();

  return (
    <SafeAreaView style={styles.container}>
      {/* CABECERA DE TABLAS */}
      <View style={styles.headerContainer}>
        <ScrollView
          horizontal={false}
          contentContainerStyle={styles.headerScroll}
          showsVerticalScrollIndicator={true}
        >
          <View style={styles.tabsGrid}>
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
          </View>
        </ScrollView>
      </View>

      <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>
            Sistema Hotelero — {activeTable || "Selecciona una tabla"}
          </Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar registros..."
            value={search}
            onChangeText={setSearch}
          />

          {/* BOTONES ESPECIALES PARA RESERVAS */}
          {activeTable === "reservas" && !showForm && (
            <View style={styles.specialButtons}>
              <TouchableOpacity
                style={[styles.addButton, { backgroundColor: "#10b981" }]}
                onPress={() => {
                  setShowForm(true);
                  // Establecer fechas por defecto al abrir el formulario
                  const fechas = getFechasPorDefecto();
                  setForm((prev) => ({
                    ...prev,
                    check_in: fechas.checkIn,
                    check_out: fechas.checkOut,
                    estado: "Pendiente",
                  }));
                }}
              >
                <Text style={styles.addButtonText}>
                  ➕ Nueva Reserva Rápida
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {!showForm && activeTable !== "reservas" && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowForm(true)}
            >
              <Text style={styles.addButtonText}>Agregar nuevo registro</Text>
            </TouchableOpacity>
          )}

          {showForm && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>
                {editingId
                  ? `Editar #${editingId}`
                  : activeTable === "reservas"
                  ? "📋 Nueva Reserva Rápida"
                  : "Nuevo Registro"}
              </Text>

              {activeTable === "reservas" && !editingId && (
                <View style={styles.quickInfo}>
                  <Text style={styles.quickInfoText}>
                    💡{" "}
                    <Text style={{ fontWeight: "bold" }}>Reserva rápida:</Text>{" "}
                    Las fechas y estado ya están preconfigurados. Solo
                    necesitas:
                  </Text>
                  <Text style={styles.quickInfoStep}>
                    1. 👉 Seleccionar habitación
                  </Text>
                  <Text style={styles.quickInfoStep}>
                    2. 👤 Nombre del huésped
                  </Text>
                  <Text style={styles.quickInfoStep}>
                    3. 📄 Documento (opcional)
                  </Text>
                </View>
              )}

              {structure.length === 0 ? (
                <Text style={{ color: "#777" }}>Sin campos disponibles.</Text>
              ) : (
                structure.map((col) => renderInput(col))
              )}

              {/* INFORMACIÓN ADICIONAL PARA RESERVAS */}
              {reservaInfo && (
                <View style={styles.reservaInfo}>
                  <Text style={styles.reservaInfoTitle}>
                    📊 Resumen de la Reserva:
                  </Text>
                  {reservaInfo.map((info, index) => (
                    <Text key={index} style={styles.reservaInfoText}>
                      {info}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.saveButton, loading && { opacity: 0.6 }]}
                  onPress={saveRecord}
                  disabled={loading}
                >
                  <Text style={styles.saveText}>
                    {editingId ? "🔄 Actualizar" : "💾 Guardar Reserva"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={clearForm}
                >
                  <Text style={styles.clearText}>❌ Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <Text style={styles.listTitle}>
            {activeTable === "reservas" ? "📋 Reservas Activas" : "Registros"}(
            {filteredRows.length})
          </Text>

          {loading && <ActivityIndicator />}

          {!loading && filteredRows.length === 0 && (
            <Text style={{ textAlign: "center", color: "#888" }}>
              No hay registros.
            </Text>
          )}

          {filteredRows.map((r, idx) => {
            const idVal = r.id;
            const estado = r.estado;

            return (
              <View key={idVal || idx} style={styles.card}>
                {/* Información principal */}
                {Object.entries(r).map(([k, v]) => {
                  if (k === "estado") {
                    return (
                      <Text key={k}>
                        <Text style={{ fontWeight: "bold" }}>{k}:</Text>{" "}
                        <Text
                          style={{
                            color: getEstadoColor(v),
                            fontWeight: "bold",
                          }}
                        >
                          {String(v ?? "")}
                        </Text>
                      </Text>
                    );
                  }
                  return (
                    <Text key={k}>
                      <Text style={{ fontWeight: "bold" }}>{k}:</Text>{" "}
                      {String(v ?? "")}
                    </Text>
                  );
                })}

                {/* BOTONES ESPECIALES SEGÚN TABLA Y ESTADO */}
                <View style={styles.cardButtons}>
                  {activeTable === "reservas" && (
                    <>
                      {estado === "Pendiente" && (
                        <TouchableOpacity
                          style={[
                            styles.specialActionButton,
                            { backgroundColor: "#3b82f6" },
                          ]}
                          onPress={() => handleCheckIn(idVal)}
                        >
                          <Text style={styles.buttonText}>✅ Check-in</Text>
                        </TouchableOpacity>
                      )}
                      {estado === "Activa" && (
                        <TouchableOpacity
                          style={[
                            styles.specialActionButton,
                            { backgroundColor: "#8b5cf6" },
                          ]}
                          onPress={() => handleCheckOut(idVal)}
                        >
                          <Text style={styles.buttonText}>🚪 Check-out</Text>
                        </TouchableOpacity>
                      )}
                    </>
                  )}

                  {activeTable === "habitaciones" &&
                    estado === "Mantenimiento" && (
                      <TouchableOpacity
                        style={[
                          styles.specialActionButton,
                          { backgroundColor: "#10b981" },
                        ]}
                        onPress={() => handleLiberarHabitacion(idVal)}
                      >
                        <Text style={styles.buttonText}>🔄 Liberar</Text>
                      </TouchableOpacity>
                    )}

                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => handleEdit(r)}
                  >
                    <Text style={styles.editText}>✏️ Editar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(idVal)}
                  >
                    <Text style={styles.deleteText}>🗑️ Eliminar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* MODAL DE SELECCIÓN DE HABITACIONES */}
      <Modal
        visible={showHabitacionesModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowHabitacionesModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🏨 Seleccionar Habitación</Text>

            {/* Filtros */}
            <View style={styles.filtrosContainer}>
              <Text style={styles.filtroLabel}>
                Filtrar por disponibilidad:
              </Text>
              <TextInput
                style={styles.filtroInput}
                placeholder="Fecha inicio (YYYY-MM-DD)"
                value={filtros.fecha_inicio}
                onChangeText={(text) =>
                  setFiltros((prev) => ({ ...prev, fecha_inicio: text }))
                }
              />
              <TextInput
                style={styles.filtroInput}
                placeholder="Fecha fin (YYYY-MM-DD)"
                value={filtros.fecha_fin}
                onChangeText={(text) =>
                  setFiltros((prev) => ({ ...prev, fecha_fin: text }))
                }
              />
              <TextInput
                style={styles.filtroInput}
                placeholder="Capacidad mínima"
                keyboardType="numeric"
                value={filtros.capacidad}
                onChangeText={(text) =>
                  setFiltros((prev) => ({ ...prev, capacidad: text }))
                }
              />
              <TextInput
                style={styles.filtroInput}
                placeholder="Tipo (Individual, Doble, etc.)"
                value={filtros.tipo}
                onChangeText={(text) =>
                  setFiltros((prev) => ({ ...prev, tipo: text }))
                }
              />
              <TouchableOpacity
                style={styles.filtrarButton}
                onPress={aplicarFiltros}
              >
                <Text style={styles.filtrarText}>🔍 Filtrar</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalList}>
              {habitacionesDisponibles.map((habitacion) => (
                <TouchableOpacity
                  key={habitacion.id}
                  style={styles.habitacionItem}
                  onPress={() => selectHabitacion(habitacion)}
                >
                  <Text style={styles.habitacionNumero}>
                    🏠 Habitación {habitacion.numero}
                  </Text>
                  <Text>📋 Tipo: {habitacion.tipo}</Text>
                  <Text>👥 Capacidad: {habitacion.capacidad} personas</Text>
                  <Text>💰 Precio: ${habitacion.precio_noche}/noche</Text>
                  <Text>🏢 Piso: {habitacion.piso}</Text>
                  {habitacion.descripcion && (
                    <Text style={styles.descripcion}>
                      {habitacion.descripcion}
                    </Text>
                  )}
                  <Text style={[styles.disponibleBadge, { color: "#10b981" }]}>
                    ✅ DISPONIBLE
                  </Text>
                </TouchableOpacity>
              ))}

              {habitacionesDisponibles.length === 0 && (
                <Text style={styles.noHabitaciones}>
                  😔 No hay habitaciones disponibles con los filtros actuales
                </Text>
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.closeModalButton}
              onPress={() => setShowHabitacionesModal(false)}
            >
              <Text style={styles.closeModalText}>❌ Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ------------------------- ESTILOS MEJORADOS -------------------------
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7f8fa" },
  headerContainer: {
    maxHeight: 120,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 4,
  },
  headerScroll: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  tabsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#e5e7eb",
    borderRadius: 8,
    margin: 4,
    minWidth: 100,
    alignItems: "center",
  },
  tabButtonActive: { backgroundColor: "#2563eb" },
  tabText: { color: "#111", fontWeight: "600", fontSize: 13 },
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
  specialButtons: {
    flexDirection: "row",
    justifyContent: "center",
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
  formTitle: {
    fontWeight: "700",
    marginBottom: 10,
    fontSize: 16,
    textAlign: "center",
  },
  // 🔹 NUEVO: Información de reserva rápida
  quickInfo: {
    backgroundColor: "#f0f9ff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#3b82f6",
  },
  quickInfoText: {
    fontSize: 14,
    marginBottom: 8,
    color: "#1e40af",
  },
  quickInfoStep: {
    fontSize: 13,
    marginLeft: 8,
    marginBottom: 4,
    color: "#374151",
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  selectInput: {
    justifyContent: "center",
    backgroundColor: "#f0f9ff",
    borderColor: "#3b82f6",
  },
  textarea: { height: 80, textAlignVertical: "top" },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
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
    flexWrap: "wrap",
  },
  specialActionButton: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    alignItems: "center",
    marginRight: 8,
    marginBottom: 8,
  },
  editButton: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    backgroundColor: "#22c55e",
    borderRadius: 8,
    alignItems: "center",
    marginRight: 8,
    marginBottom: 8,
  },
  deleteButton: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    backgroundColor: "#ef4444",
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  editText: { color: "#fff", fontWeight: "700" },
  deleteText: { color: "#fff", fontWeight: "700" },
  buttonText: { color: "#fff", fontWeight: "700" },

  // 🔹 NUEVOS ESTILOS PARA MEJOR UX
  label: {
    fontWeight: "600",
    marginBottom: 5,
    color: "#374151",
    fontSize: 14,
  },
  dateHelp: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
    fontStyle: "italic",
  },
  helpText: {
    fontSize: 12,
    color: "#10b981",
    marginTop: 2,
    fontStyle: "italic",
  },

  // Información de reserva
  reservaInfo: {
    backgroundColor: "#f0f9ff",
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#10b981",
  },
  reservaInfoTitle: {
    fontWeight: "bold",
    marginBottom: 8,
    color: "#065f46",
    fontSize: 15,
  },
  reservaInfoText: {
    fontSize: 14,
    marginBottom: 4,
  },

  // Estilos del modal
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    width: "90%",
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    textAlign: "center",
  },
  filtrosContainer: {
    marginBottom: 15,
  },
  filtroLabel: {
    fontWeight: "600",
    marginBottom: 8,
    color: "#374151",
  },
  filtroInput: {
    backgroundColor: "#f9f9f9",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
  },
  filtrarButton: {
    backgroundColor: "#2563eb",
    padding: 10,
    borderRadius: 5,
    alignItems: "center",
  },
  filtrarText: {
    color: "white",
    fontWeight: "bold",
  },
  modalList: {
    maxHeight: 300,
  },
  habitacionItem: {
    backgroundColor: "#f8f9fa",
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e9ecef",
  },
  habitacionNumero: {
    fontWeight: "bold",
    fontSize: 16,
    marginBottom: 5,
  },
  descripcion: {
    fontStyle: "italic",
    color: "#666",
    marginTop: 5,
  },
  disponibleBadge: {
    fontWeight: "bold",
    marginTop: 8,
    fontSize: 12,
  },
  noHabitaciones: {
    textAlign: "center",
    color: "#666",
    fontStyle: "italic",
    marginVertical: 20,
  },
  closeModalButton: {
    backgroundColor: "#6c757d",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 15,
  },
  closeModalText: {
    color: "white",
    fontWeight: "bold",
  },
});
