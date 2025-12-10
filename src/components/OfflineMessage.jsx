import { useState, useEffect, useRef, useCallback } from 'react';
import { Wifi, WifiOff, Send, Image, X } from 'lucide-react';

const STORAGE_KEYS = {
  messages: 'offline_messages',
  contact: 'offline_contact',
  offlineTimestamp: 'offline_timestamp',
};

const STATUS_COPY = {
  sending: { label: 'Sending...', className: 'text-gray-600' },
  delivered: { label: 'Delivered', className: 'text-blue-500' },
  connected: { label: '', className: '' }, // hide the purple connected tag in status line
};

const safeNavigatorStatus = () =>
  typeof navigator !== 'undefined' ? navigator.onLine : true;

const getStoredMessages = () => {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.messages);
    if (!saved) {
      return [];
    }
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? parsed.map((message) =>
          message.status === 'read'
            ? { ...message, status: 'delivered' }
            : message
        )
      : [];
  } catch (error) {
    console.warn('Failed to read cached messages', error);
    return [];
  }
};

const getStoredContact = () => {
  if (typeof window === 'undefined') {
    return '';
  }

  try {
    return window.localStorage.getItem(STORAGE_KEYS.contact) || '';
  } catch (error) {
    console.warn('Failed to read cached contact', error);
    return '';
  }
};

const getStoredOfflineTimestamp = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEYS.offlineTimestamp);
  } catch (error) {
    console.warn('Failed to read cached offline timestamp', error);
    return null;
  }
};

const formatTimestamp = (value = new Date()) => {
  const target = value instanceof Date ? value : new Date(value);
  const hours = target.getHours();
  const minutes = target.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  const displayMinutes = minutes < 10 ? `0${minutes}` : minutes;
  return `${ampm} ${displayHours}:${displayMinutes}`;
};

const useTimeoutManager = () => {
  const timeoutsRef = useRef(new Set());

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current.clear();
    };
  }, []);

  const queueTimeout = useCallback((callback, delay) => {
    const id = window.setTimeout(() => {
      timeoutsRef.current.delete(id);
      callback();
    }, delay);

    timeoutsRef.current.add(id);
    return id;
  }, []);

  return queueTimeout;
};

export default function OfflineMessage() {
  const [networkOnline, setNetworkOnline] = useState(safeNavigatorStatus);
  const [messages, setMessages] = useState(getStoredMessages);
  const [inputText, setInputText] = useState('');
  const [contactName, setContactName] = useState(getStoredContact);
  const [showModal, setShowModal] = useState(false);
  const [modalInput, setModalInput] = useState('');
  const [fadeOut, setFadeOut] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [showConnectionPrompt, setShowConnectionPrompt] = useState(false);
  const [showBlockingMessage, setShowBlockingMessage] = useState(false);
  const [exitConfirmed, setExitConfirmed] = useState(() => safeNavigatorStatus());
  const [offlineTimestamp, setOfflineTimestamp] = useState(
    getStoredOfflineTimestamp
  );
  const [showBlackScreen, setShowBlackScreen] = useState(false);
  const [blackScreenMessage, setBlackScreenMessage] = useState('');
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesRef = useRef(messages);
  const networkStatusRef = useRef(networkOnline);
  const queueTimeout = useTimeoutManager();

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    networkStatusRef.current = networkOnline;
  }, [networkOnline]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (offlineTimestamp) {
      window.localStorage.setItem(STORAGE_KEYS.offlineTimestamp, offlineTimestamp);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.offlineTimestamp);
    }
  }, [offlineTimestamp]);

  useEffect(() => {
    const handleOnline = () => {
      setFadeOut(true);
      queueTimeout(() => setFadeOut(false), 2000);
      setNetworkOnline(true);
      setShowBlockingMessage(false);
      const hasMessages = messagesRef.current.length > 0;
      setShowConnectionPrompt(hasMessages);
      setExitConfirmed(!hasMessages);

      if (!hasMessages) return;

      setMessages((prev) => {
        if (!prev.length) return prev;
        const lastIndex = prev.length - 1;
        const next = prev.map((message, index) => {
          if (message.status === 'connected' && index !== lastIndex) {
            return { ...message, status: 'delivered' };
          }
          return message;
        });

        next[lastIndex] = { ...next[lastIndex], status: 'connected' };
        return next;
      });
    };

    const handleOffline = () => {
      setNetworkOnline(false);
      setShowConnectionPrompt(false);
      setShowBlockingMessage(false);
      setExitConfirmed(false);
      setFadeOut(false);
      setOfflineTimestamp(new Date().toISOString());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [queueTimeout]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEYS.contact, contactName);
  }, [contactName]);

  useEffect(() => {
    if (networkOnline) return;
    setMessages((prev) => {
      const lastIndex = prev.length - 1;
      return prev.map((message, index) =>
        message.status === 'connected' && index !== lastIndex
          ? { ...message, status: 'delivered' }
          : message
      );
    });
  }, [networkOnline]);

  useEffect(() => {
    if (!networkOnline && !offlineTimestamp) {
      setOfflineTimestamp(new Date().toISOString());
    }
  }, [networkOnline, offlineTimestamp]);

  const statusBarTime = offlineTimestamp
    ? formatTimestamp(offlineTimestamp)
    : formatTimestamp();

  // On fresh app launch (e.g., after build), clear cached state to start clean
  useEffect(() => {
    setMessages([]);
    setInputText('');
    setSelectedImage(null);
    setContactName('');
    setOfflineTimestamp(null);

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEYS.messages);
      window.localStorage.removeItem(STORAGE_KEYS.contact);
      window.localStorage.removeItem(STORAGE_KEYS.offlineTimestamp);
    }
  }, []);

  const openBlackScreen = (text) => {
    setBlackScreenMessage(text || '');
    setShowBlackScreen(true);
  };

  const closeBlackScreen = () => {
    setShowBlackScreen(false);
    setBlackScreenMessage('');
  };

  const openContactModal = () => {
    setModalInput(contactName);
    setShowModal(true);
  };

  const saveContact = () => {
    const trimmed = modalInput.trim();
    if (trimmed) {
      setContactName(trimmed);
    }
    setShowModal(false);
  };

  const handleImageSelect = (event) => {
    const [file] = event.target.files || [];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => setSelectedImage(reader.result);
    reader.readAsDataURL(file);
  };

  const resetComposer = () => {
    setInputText('');
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const sendMessage = () => {
    const trimmed = inputText.trim();
    if (networkOnline || (!trimmed && !selectedImage)) return;

    const newMessage = {
      id: Date.now(),
      text: trimmed,
      image: selectedImage,
      timestamp: formatTimestamp(),
      status: 'sending',
    };

    setMessages((prev) => [...prev, newMessage]);
    resetComposer();

    queueTimeout(() => {
      setMessages((prev) => {
        const index = prev.findIndex((message) => message.id === newMessage.id);
        if (index === -1) return prev;
        const next = [...prev];
        next[index] = { ...next[index], status: 'delivered' };
        return next;
      });
    }, 2000);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const handleConnectionChoice = (shouldExit) => {
    if (shouldExit) {
      setShowConnectionPrompt(false);
      setExitConfirmed(true);
      setShowBlockingMessage(false);
      setMessages((prev) => {
        if (prev.length <= 1) return prev;
        const lastMessage = prev[prev.length - 1];
        return lastMessage ? [{ ...lastMessage }] : [];
      });
      return;
    }

    setShowConnectionPrompt(false);
    setShowBlockingMessage(true);
  };

  const composerDisabled =
    networkOnline || showBlockingMessage || showConnectionPrompt;
  const canSend =
    !composerDisabled && (inputText.trim() !== '' || Boolean(selectedImage));
  const connectedMessage = messages.find(
    (message) => message.status === 'connected'
  );

  if (networkOnline && exitConfirmed) {
    return (
      <>
        <div className="flex h-screen w-full flex-col items-center justify-center bg-black px-6 text-center">
          <Wifi className="mb-6 h-16 w-16 text-gray-400" />
          <div className="space-y-3">
            <p className="text-lg text-gray-400">Your connection is too strong.</p>
            <p className="text-sm text-gray-500">
              You can only enter when you disconnect.
            </p>
            <p className="text-xs text-gray-600">Turn off WiFi and refresh.</p>
          </div>

          {connectedMessage && (
            <div className="mt-10 w-full max-w-md rounded-3xl border border-gray-800 bg-[#0b0b0b] p-4 text-left">
              <p className="text-xs text-gray-500 mb-2">Last signal</p>
              {connectedMessage.image && (
                <img
                  src={connectedMessage.image}
                  alt="attachment"
                  className="mb-3 h-auto w-full rounded-2xl"
                />
              )}
              {connectedMessage.text && (
                <button
                  type="button"
                  onClick={() => openBlackScreen(connectedMessage.text)}
                  className="w-full rounded-2xl bg-[#0b84ff] px-4 py-3 text-left text-white transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-blue-300"
                >
                  {connectedMessage.text}
                </button>
              )}
              <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                <span>{connectedMessage.timestamp}</span>
                <span className="text-red-400">Message failed to send</span>
              </div>
            </div>
          )}
        </div>

        {showBlackScreen && (
          <button
            type="button"
            onClick={closeBlackScreen}
            className="fixed inset-0 z-50 flex items-start justify-start bg-black text-left"
            aria-label="Close last signal view"
          >
            <span className="m-4 text-[11px] text-gray-500">{blackScreenMessage}</span>
          </button>
        )}
      </>
    );
  }

  return (
    <div
      className={`flex h-screen w-full flex-col bg-black transition-opacity duration-[2000ms] ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex items-center justify-between bg-black px-6 pb-2 pt-3 text-sm text-white">
        <span className="font-medium">{statusBarTime}</span>
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4" />
          <div className="flex gap-0.5">
            <div className="h-3 w-1 rounded-full bg-white opacity-30" />
            <div className="h-3 w-1 rounded-full bg-white opacity-30" />
            <div className="h-3 w-1 rounded-full bg-white opacity-30" />
            <div className="h-3 w-1 rounded-full bg-white opacity-30" />
          </div>
          <span className="ml-1">100%</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-gray-800 bg-[#1c1c1e] px-4 py-3">
        <button type="button" className="text-lg text-blue-500">
          ‹
        </button>
        <div className="flex flex-1 flex-col items-center gap-1">
          <button
            type="button"
            className="flex items-center gap-2"
            onClick={openContactModal}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-700 text-xs text-gray-500">
              {contactName ? contactName.charAt(0).toUpperCase() : '?'}
            </div>
            <span className="text-white font-semibold">
              {contactName || 'No recipient'}
            </span>
          </button>
          <span className="text-xs text-gray-500">
            {networkOnline ? 'Connection detected' : 'No connection'}
          </span>
        </div>
        <button type="button" className="text-lg text-blue-500 opacity-0">
          ›
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-black px-4 py-4">
        {messages.length === 0 && (
          <div className="mt-12 space-y-2 text-center">
            <p className="text-sm text-gray-600">Send a message you can’t send.</p>
          </div>
        )}

        {messages.map((message, index) => {
          const status = STATUS_COPY[message.status] ?? STATUS_COPY.sending;
          const isLast = index === messages.length - 1;
          const hideStatus =
            message.status === 'delivered' && isLast && messages.length > 0;
          return (
            <div key={message.id}>
              <div className="flex items-end justify-end gap-2">
                <span className="mb-1 text-xs text-gray-600">
                  {message.timestamp}
                </span>
                <div className="max-w-[70%]">
                  {message.image && (
                    <div className="mb-1 rounded-2xl rounded-tr-sm bg-[#0b84ff] p-1">
                      <img
                        src={message.image}
                        alt="attachment"
                        className="h-auto max-w-full rounded-xl"
                      />
                    </div>
                  )}
                  {message.text && (
                    <div className="break-words rounded-2xl rounded-tr-sm bg-[#0b84ff] px-4 py-2 text-white">
                      {message.text}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-1 flex justify-end">
                {!hideStatus && status.label && (
                  <span className={`text-xs ${status.className}`}>
                    {status.label}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {selectedImage && (
        <div className="border-t border-gray-800 bg-[#1c1c1e] px-4 py-2">
          <div className="relative inline-block">
            <img src={selectedImage} alt="preview" className="h-20 rounded-lg" />
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-gray-700"
            >
              <X className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>
      )}

      <div className="border-t border-gray-800 bg-[#1c1c1e] px-2 py-2">
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={composerDisabled}
            className={`mb-1 flex h-8 w-8 items-center justify-center rounded-full bg-gray-800 ${
              composerDisabled ? 'cursor-not-allowed opacity-40' : ''
            }`}
          >
            <Image className="h-5 w-5 text-gray-400" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />

          <div
            className={`flex flex-1 items-center gap-2 rounded-3xl bg-[#2c2c2e] px-4 py-2 ${
              composerDisabled ? 'opacity-50' : ''
            }`}
          >
            <button type="button" className="text-gray-400" disabled>
              <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                />
                <line
                  x1="7"
                  y1="12"
                  x2="17"
                  y2="12"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>

            <input
              type="text"
              disabled={composerDisabled}
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                composerDisabled ? 'Turn off WiFi to send' : 'iMessage'
              }
              className="flex-1 bg-transparent text-white placeholder-gray-600 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={sendMessage}
            disabled={!canSend}
            className={`mb-1 flex h-8 w-8 items-center justify-center rounded-full ${
              canSend ? 'bg-[#0b84ff]' : 'bg-gray-700 opacity-50'
            }`}
          >
            <Send className="h-4 w-4 text-white" />
          </button>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-30 flex flex-col bg-black bg-opacity-95">
          <div className="flex items-center justify-between border-b border-gray-800 bg-[#1c1c1e] px-4 py-3">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="text-base text-blue-500"
            >
              Cancel
            </button>
            <span className="font-semibold text-white">New message</span>
            <span className="text-base text-blue-500 opacity-0">Done</span>
          </div>

          <div className="border-b border-gray-800 bg-[#1c1c1e] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400">To:</span>
              <input
                type="text"
                value={modalInput}
                onChange={(event) => setModalInput(event.target.value)}
                placeholder="Enter name, email, or phone"
                className="flex-1 bg-transparent text-base text-white placeholder-gray-600 outline-none"
                autoFocus
              />
              {modalInput && (
                <button
                  type="button"
                  onClick={() => setModalInput('')}
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-700"
                >
                  <X className="h-3 w-3 text-gray-400" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 bg-black px-4 py-4">
            {modalInput.trim() ? (
              <button
                type="button"
                onClick={saveContact}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-3 active:bg-gray-900"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-700">
                  <span className="text-lg text-white">
                    {modalInput.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 text-left">
                  <p className="font-medium text-white">{modalInput}</p>
                  <p className="text-sm text-gray-500">New contact</p>
                </div>
              </button>
            ) : (
              <div className="mt-20 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-800">
                  <svg
                    className="h-8 w-8 text-gray-600"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
                <p className="text-sm text-gray-600">Enter a contact</p>
              </div>
            )}
          </div>

          <div className="h-16 border-t border-gray-800 bg-[#1c1c1e]" />
        </div>
      )}

      {showConnectionPrompt && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black bg-opacity-90 px-6 text-center">
          <div className="space-y-4">
            <Wifi className="mx-auto h-12 w-12 text-gray-300" />
            <div className="space-y-2">
              <p className="text-base text-gray-200">Connection detected.</p>
              <p className="text-sm text-gray-400">
                The last message is not yet delivered.
                <br />
                Still exit?
              </p>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => handleConnectionChoice(true)}
                className="rounded-full border border-gray-600 px-6 py-2 text-sm text-gray-100"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => handleConnectionChoice(false)}
                className="rounded-full bg-blue-500 px-6 py-2 text-sm text-white"
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}

      {showBlockingMessage && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black bg-opacity-95 px-8 text-center">
          <div className="space-y-3">
            <p className="text-lg text-gray-200">
              Please disconnect WiFi to send messages again.
            </p>
            <p className="text-xs text-gray-500">
              System message. This stays until WiFi is disconnected.
            </p>
          </div>
        </div>
      )}

      {showBlackScreen && (
        <button
          type="button"
          onClick={closeBlackScreen}
          className="fixed inset-0 z-50 flex items-start justify-start bg-black text-left"
          aria-label="Close last signal view"
        >
          <span className="m-4 text-[11px] text-gray-500">{blackScreenMessage}</span>
        </button>
      )}
    </div>
  );
}

