import { KosTheme } from "@/constants/theme";
import {
  cancelReminderById,
  scheduleKosReminder,
} from "@/services/notificationService";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

type Note = {
  id: string;
  user_id: string;
  title: string;
  content: string | null;
  created_at: string;
};

export default function NotesScreen() {
  const { user } = useAuth();

  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // State untuk fitur Update (Edit)
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const [scheduledNoteIds, setScheduledNoteIds] = useState<
    Record<string, string>
  >({});
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);
  const reminderTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});

  function clearNoteTimer(noteId: string) {
    const existing = reminderTimersRef.current[noteId];
    if (existing) {
      clearTimeout(existing);
      delete reminderTimersRef.current[noteId];
    }
  }

  function showNotice(titleText: string, message: string) {
    if (Platform.OS === "web") {
      window.alert(`${titleText}: ${message}`);
    } else {
      Alert.alert(titleText, message);
    }
  }

  async function handleScheduleNoteReminder(note: Note) {
    setReminderBusyId(note.id);
    try {
      const identifier = await scheduleKosReminder({
        title: `Pengingat: ${note.title}`,
        body: note.content?.trim() || "Buka KosMate untuk melihat catatan ini.",
        seconds: 10,
        screen: "/notes",
        extraData: { noteId: note.id },
      });

      setScheduledNoteIds((prev) => ({ ...prev, [note.id]: identifier }));
      clearNoteTimer(note.id);
      reminderTimersRef.current[note.id] = setTimeout(() => {
        setScheduledNoteIds((prev) => {
          const next = { ...prev };
          delete next[note.id];
          return next;
        });
        delete reminderTimersRef.current[note.id];
      }, 10500);

      showNotice(
        "Pengingat Dijadwalkan",
        "Notifikasi catatan akan muncul dalam 10 detik.",
      );
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Gagal menjadwalkan pengingat catatan.";
      showNotice("Gagal Menjadwalkan", msg);
    } finally {
      setReminderBusyId(null);
    }
  }

  async function handleCancelNoteReminder(noteId: string) {
    const identifier = scheduledNoteIds[noteId];
    if (!identifier) return;

    setReminderBusyId(noteId);
    try {
      await cancelReminderById(identifier);
      clearNoteTimer(noteId);
      setScheduledNoteIds((prev) => {
        const next = { ...prev };
        delete next[noteId];
        return next;
      });
      showNotice("Pengingat Dibatalkan", "Pengingat catatan telah dibatalkan.");
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Gagal membatalkan pengingat catatan.";
      showNotice("Gagal Membatalkan", msg);
    } finally {
      setReminderBusyId(null);
    }
  }

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  // 1. READ (Ambil data dari tabel yang ada)
  const loadNotes = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("notes")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setNotes(data ?? []);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : "Gagal memuat catatan";
      if (Platform.OS === "web") {
        window.alert("Gagal Memuat Catatan: " + msg);
      } else {
        Alert.alert("Gagal Memuat Catatan", msg);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  // 2. CREATE (Tambah catatan baru)
  async function addNote() {
    if (!user) {
      if (Platform.OS === "web") {
        window.alert("Kamu belum login.");
      } else {
        Alert.alert("Gagal", "Kamu belum login.");
      }
      return;
    }

    if (!title.trim()) {
      if (Platform.OS === "web") {
        window.alert("Judul catatan wajib diisi.");
      } else {
        Alert.alert("Perhatian", "Judul catatan wajib diisi.");
      }
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.from("notes").insert({
        user_id: user.id,
        title: title.trim(),
        content: content.trim() || null,
      });

      if (error) throw error;

      setTitle("");
      setContent("");
      if (Platform.OS === "web") {
        window.alert("Catatan berhasil disimpan.");
      } else {
        Alert.alert("Berhasil", "Catatan berhasil disimpan.");
      }
      await loadNotes();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Gagal menyimpan";
      if (Platform.OS === "web") {
        window.alert("Gagal Menyimpan: " + msg);
      } else {
        Alert.alert("Gagal Menyimpan", msg);
      }
    } finally {
      setSaving(false);
    }
  }

  // 3. UPDATE (Edit catatan yang sudah ada di tabel)
  async function handleUpdateNote() {
    if (!editingNote || !editTitle.trim()) {
      if (Platform.OS === "web") {
        window.alert("Judul catatan tidak boleh kosong.");
      } else {
        Alert.alert("Perhatian", "Judul catatan tidak boleh kosong.");
      }
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("notes")
        .update({
          title: editTitle.trim(),
          content: editContent.trim() || null,
        })
        .eq("id", editingNote.id);

      if (error) throw error;

      if (Platform.OS === "web") {
        window.alert("Catatan berhasil diperbarui.");
      } else {
        Alert.alert("Berhasil", "Catatan berhasil diperbarui.");
      }
      setEditingNote(null);
      await loadNotes();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Gagal memperbarui";
      if (Platform.OS === "web") {
        window.alert("Gagal Memperbarui: " + msg);
      } else {
        Alert.alert("Gagal Memperbarui", msg);
      }
    } finally {
      setSaving(false);
    }
  }

  // 4. DELETE (Hapus catatan dari tabel)
  async function executeDelete(id: string) {
    try {
      const { error } = await supabase.from("notes").delete().eq("id", id);

      if (error) {
        console.error("Gagal menghapus:", error);
        if (Platform.OS === "web") {
          window.alert("Gagal Menghapus: " + error.message);
        } else {
          Alert.alert("Gagal Menghapus", error.message);
        }
        return;
      }

      const scheduledIdentifier = scheduledNoteIds[id];
      if (scheduledIdentifier) {
        await cancelReminderById(scheduledIdentifier);
        clearNoteTimer(id);
        setScheduledNoteIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }

      // Optimistic update UI
      setNotes((prev) => prev.filter((item) => item.id !== id));
      if (Platform.OS === "web") {
        window.alert("Catatan berhasil dihapus.");
      } else {
        Alert.alert("Berhasil", "Catatan berhasil dihapus.");
      }
    } catch (error: unknown) {
      console.error("Kesalahan hapus:", error);
      const msg =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menghapus.";
      if (Platform.OS === "web") {
        window.alert("Terjadi Kesalahan: " + msg);
      } else {
        Alert.alert("Terjadi Kesalahan", msg);
      }
    }
  }

  function confirmDelete(id: string) {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "Apakah kamu yakin ingin menghapus catatan ini?",
      );
      if (confirmed) {
        executeDelete(id);
      }
      return;
    }

    Alert.alert(
      "Hapus Catatan",
      "Apakah kamu yakin ingin menghapus catatan ini?",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => executeDelete(id),
        },
      ],
    );
  }

  useEffect(() => {
    if (!user) return;

    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("notes")
          .select("*")
          .order("created_at", { ascending: false });

        if (!active) return;
        if (error) throw error;
        setNotes(data ?? []);
      } catch (error: unknown) {
        if (!active) return;
        const msg =
          error instanceof Error ? error.message : "Gagal memuat catatan";
        if (Platform.OS === "web") {
          window.alert("Gagal Memuat Catatan: " + msg);
        } else {
          Alert.alert("Gagal Memuat Catatan", msg);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const timers = reminderTimersRef.current;
    return () => {
      Object.values(timers).forEach((timeoutId) => clearTimeout(timeoutId));
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
        >
          <Text style={styles.backButtonText}>Kembali</Text>
        </Pressable>

        <Text style={styles.heading}>Catatan KosMate</Text>
        <Text style={styles.subtitle}>
          Simpan catatan kegiatan dan kebutuhan kos kamu.
        </Text>

        {/* Form Tambah Catatan */}
        <View style={styles.formCard}>
          <TextInput
            style={styles.input}
            placeholder="Judul catatan"
            placeholderTextColor={KosTheme.colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Isi catatan..."
            placeholderTextColor={KosTheme.colors.textMuted}
            value={content}
            onChangeText={setContent}
            multiline
          />

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={addNote}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={KosTheme.colors.primaryText} />
            ) : (
              <Text style={styles.buttonText}>Simpan Catatan</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Daftar Catatan</Text>

        {loading ? (
          <ActivityIndicator color={KosTheme.colors.primary} />
        ) : (
          <FlatList
            data={notes}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Belum ada catatan.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.noteCard}>
                <View style={styles.noteHeader}>
                  <Text style={styles.noteTitle}>{item.title}</Text>

                  {/* Tombol Aksi Edit & Hapus */}
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() => {
                        setEditingNote(item);
                        setEditTitle(item.title);
                        setEditContent(item.content ?? "");
                      }}
                      style={({ pressed }) => [
                        styles.editBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.editBtnText}>Edit</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => confirmDelete(item.id)}
                      style={({ pressed }) => [
                        styles.deleteBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.deleteBtnText}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.noteContent}>
                  {item.content || "Tidak ada isi catatan."}
                </Text>

                <View style={styles.noteReminderRow}>
                  {scheduledNoteIds[item.id] ? (
                    <>
                      <Text style={styles.reminderStatusText}>
                        Pengingat aktif (10 detik)
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Batalkan pengingat untuk ${item.title}`}
                        accessibilityState={{
                          disabled: reminderBusyId === item.id,
                        }}
                        disabled={reminderBusyId === item.id}
                        onPress={() => handleCancelNoteReminder(item.id)}
                        style={({ pressed }) => [
                          styles.reminderCancelBtn,
                          reminderBusyId === item.id && styles.disabledControl,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.reminderCancelBtnText}>
                          Batalkan Pengingat
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Jadwalkan pengingat 10 detik untuk ${item.title}`}
                      accessibilityState={{
                        disabled: reminderBusyId === item.id,
                      }}
                      disabled={reminderBusyId === item.id}
                      onPress={() => handleScheduleNoteReminder(item)}
                      style={({ pressed }) => [
                        styles.reminderBtn,
                        reminderBusyId === item.id && styles.disabledControl,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.reminderBtnText}>
                        Ingatkan 10 Detik
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          />
        )}

        {/* Pop-up Modal untuk Edit Catatan */}
        <Modal visible={!!editingNote} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Edit Catatan</Text>

              <TextInput
                style={styles.input}
                placeholder="Judul catatan"
                placeholderTextColor={KosTheme.colors.textMuted}
                value={editTitle}
                onChangeText={setEditTitle}
              />

              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Isi catatan..."
                placeholderTextColor={KosTheme.colors.textMuted}
                value={editContent}
                onChangeText={setEditContent}
                multiline
              />

              <View style={styles.modalActionRow}>
                <Pressable
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => setEditingNote(null)}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </Pressable>

                <Pressable
                  style={[styles.modalBtn, styles.saveBtn]}
                  onPress={handleUpdateNote}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>Simpan Perubahan</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: KosTheme.colors.bg,
  },
  container: {
    flex: 1,
    backgroundColor: KosTheme.colors.bg,
    paddingHorizontal: KosTheme.spacing.lg,
    paddingTop: KosTheme.spacing.sm,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: KosTheme.colors.primary,
  },
  subtitle: {
    color: KosTheme.colors.textMuted,
    marginTop: 4,
    marginBottom: KosTheme.spacing.md,
    fontSize: 14,
  },
  formCard: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    gap: 10,
  },
  input: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    color: KosTheme.colors.text,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: 13,
    borderRadius: KosTheme.radius.sm,
    fontSize: 14,
  },
  textArea: {
    height: 82,
    textAlignVertical: "top",
  },
  button: {
    backgroundColor: KosTheme.colors.primary,
    padding: 14,
    borderRadius: KosTheme.radius.sm,
    alignItems: "center",
  },
  buttonText: {
    color: KosTheme.colors.primaryText,
    fontWeight: "bold",
    fontSize: 15,
  },
  sectionTitle: {
    color: KosTheme.colors.text,
    fontSize: 18,
    fontWeight: "bold",
    marginTop: KosTheme.spacing.lg,
    marginBottom: KosTheme.spacing.sm,
  },
  listContent: {
    paddingBottom: 28,
    gap: 10,
  },
  emptyBox: {
    backgroundColor: KosTheme.colors.surface,
    borderRadius: KosTheme.radius.md,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.lg,
    alignItems: "center",
  },
  emptyText: {
    color: KosTheme.colors.textMuted,
    textAlign: "center",
    fontSize: 14,
  },
  noteCard: {
    backgroundColor: KosTheme.colors.surface,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    padding: KosTheme.spacing.md,
    borderRadius: KosTheme.radius.md,
    gap: 8,
  },
  noteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  noteTitle: {
    color: KosTheme.colors.primary,
    fontWeight: "bold",
    fontSize: 16,
    flex: 1,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  editBtn: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: KosTheme.radius.sm,
  },
  editBtnText: {
    color: KosTheme.colors.text,
    fontSize: 12,
    fontWeight: "600",
  },
  deleteBtn: {
    backgroundColor: KosTheme.colors.dangerSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: KosTheme.radius.sm,
  },
  deleteBtnText: {
    color: KosTheme.colors.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  noteContent: {
    color: KosTheme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  noteReminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: KosTheme.colors.border,
  },
  reminderStatusText: {
    color: "#5EEAD4",
    fontSize: 13,
    fontWeight: "600",
  },
  reminderBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: "#64748B",
    paddingHorizontal: 14,
    borderRadius: KosTheme.radius.sm,
  },
  reminderBtnText: {
    color: KosTheme.colors.text,
    fontSize: 13,
    fontWeight: "600",
  },
  reminderCancelBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: KosTheme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: KosTheme.colors.danger,
    paddingHorizontal: 14,
    borderRadius: KosTheme.radius.sm,
  },
  reminderCancelBtnText: {
    color: "#FCA5A5",
    fontSize: 13,
    fontWeight: "bold",
  },
  disabledControl: {
    opacity: 0.5,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: KosTheme.spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderRadius: KosTheme.radius.sm,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
  },
  backButtonText: {
    color: KosTheme.colors.primary,
    fontSize: 15,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: KosTheme.colors.surface,
    padding: 20,
    borderRadius: KosTheme.radius.lg,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
    gap: 12,
  },
  modalTitle: {
    color: KosTheme.colors.primary,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 4,
  },
  modalActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 4,
  },
  modalBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: KosTheme.radius.sm,
  },
  cancelBtn: {
    backgroundColor: KosTheme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: KosTheme.colors.border,
  },
  cancelBtnText: {
    color: KosTheme.colors.text,
    fontWeight: "600",
  },
  saveBtn: {
    backgroundColor: KosTheme.colors.primary,
  },
  saveBtnText: {
    color: KosTheme.colors.primaryText,
    fontWeight: "bold",
  },
  pressed: {
    opacity: 0.8,
  },
});
