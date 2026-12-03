import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Mic, Train, MapPin } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { getStrings } from '../utils/i18n';

export function TrainSearchBar({ initialQuery = '', onSearchSubmit }) {
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState({ trains: [], stations: [] });
  const [open, setOpen] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const { language } = useAuth();
  const t = getStrings(language);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions({ trains: [], stations: [] });
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest(`/trains/autocomplete?q=${encodeURIComponent(trimmed)}`);
        setSuggestions(res);
        setOpen(true);
      } catch {
        // ignore autocomplete errors silently
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  const submitSearch = (val) => {
    const q = (val !== undefined ? val : query).trim();
    setOpen(false);
    if (onSearchSubmit) {
      onSearchSubmit(q);
    } else {
      navigate(`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    }
  };

  const handleVoiceSearch = () => {
    setVoiceNotice('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice(t.voiceUnsupported);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        setQuery(spoken);
        submitSearch(spoken);
      }
    };
    recognition.onerror = () => {
      setVoiceNotice('Could not capture voice input. Please type your train number or station.');
    };
    recognition.start();
  };

  const hasSuggestions = suggestions.trains.length > 0 || suggestions.stations.length > 0;

  return (
    <div ref={wrapRef} className="search-box-wrap">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch();
        }}
        style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}
      >
        <div style={{ flex: '1 1 280px', position: 'relative' }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => hasSuggestions && setOpen(true)}
            placeholder={t.searchPlaceholder}
            aria-label="Search trains by number, name, or station"
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleVoiceSearch}
          title="Voice search (future-ready)"
          aria-label="Voice search"
        >
          <Mic size={18} />
        </button>
        <button type="submit" className="btn btn-accent">
          <Search size={18} /> {t.searchBtn}
        </button>
      </form>

      {voiceNotice && (
        <div className="banner banner-info" style={{ marginTop: '0.6rem', marginBottom: 0 }}>
          {voiceNotice}
        </div>
      )}

      {open && hasSuggestions && (
        <div className="autocomplete-dropdown" role="listbox">
          {suggestions.trains.length > 0 && (
            <>
              <div className="autocomplete-section-title">Matching Trains</div>
              {suggestions.trains.map((tr) => (
                <button
                  key={`tr-${tr.id}`}
                  type="button"
                  className="autocomplete-item"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/tracking/${tr.id}`);
                  }}
                >
                  <span>
                    <Train size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    <strong className="mono">{tr.train_number}</strong> — {tr.train_name}
                  </span>
                  <span className="pill pill-info">{tr.source_code} → {tr.destination_code}</span>
                </button>
              ))}
            </>
          )}
          {suggestions.stations.length > 0 && (
            <>
              <div className="autocomplete-section-title">Matching Stations</div>
              {suggestions.stations.map((st) => (
                <button
                  key={`st-${st.id}`}
                  type="button"
                  className="autocomplete-item"
                  onClick={() => {
                    setQuery(st.name);
                    submitSearch(st.code);
                  }}
                >
                  <span>
                    <MapPin size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    <strong>{st.name}</strong> ({st.code})
                  </span>
                  <span className="muted">{st.city}, {st.state}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
