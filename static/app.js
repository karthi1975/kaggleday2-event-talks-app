// -------------------------------------------------------------
// BigQuery Release Notes Tracker - Application Logic
// -------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    let releaseEntries = [];
    let activeFilter = 'all';
    let searchQuery = '';
    let sortOrder = 'newest';

    // DOM Elements
    const notesContainer = document.getElementById('notes-container');
    const searchInput = document.getElementById('search-input');
    const filterBadgesContainer = document.getElementById('filter-badges');
    const sortSelect = document.getElementById('sort-select');
    const refreshBtn = document.getElementById('refresh-btn');
    const statusText = document.getElementById('status-text');
    const statusIndicator = document.querySelector('.status-indicator');
    
    // Stats elements
    const statTotal = document.getElementById('stat-total');
    const statFeatures = document.getElementById('stat-features');
    const statIssues = document.getElementById('stat-issues');
    const statLastSync = document.getElementById('stat-last-sync');

    // Modal elements
    const tweetModal = document.getElementById('tweet-modal');
    const modalClose = document.getElementById('modal-close');
    const modalBackdrop = document.getElementById('modal-backdrop');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnSubmitTweet = document.getElementById('btn-submit-tweet');
    const charCountSpan = document.getElementById('char-count');
    const progressCircle = document.getElementById('progress-ring-circle');
    const charCountWrapper = document.querySelector('.char-count-wrapper');

    // Toast elements
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');

    // Constants
    const CHAR_LIMIT = 280;
    const RING_CIRCUMFERENCE = 56.548; // 2 * pi * r (r = 9)

    // Init App
    fetchReleaseNotes();

    // -------------------------------------------------------------
    // Data Fetching & Sync
    // -------------------------------------------------------------

    async function fetchReleaseNotes() {
        setLoadingState(true);
        updateStatus('Syncing feed...', 'syncing');

        try {
            const response = await fetch('/api/release-notes');
            const data = await response.json();

            if (data.error) {
                throw new Error(data.error);
            }

            releaseEntries = data.entries || [];
            updateStats();
            renderApp();
            updateStatus('Connected', 'connected');
            statLastSync.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            showToast('Feed synced successfully!');
        } catch (error) {
            console.error(error);
            updateStatus('Connection Error', 'error');
            showToast('Failed to sync release notes: ' + error.message, 4000);
            renderEmptyState('Failed to load release notes. Please check your network connection.');
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            refreshBtn.classList.add('loading');
            refreshBtn.disabled = true;
            refreshBtn.querySelector('.spinner-icon').classList.add('spinning');
            notesContainer.innerHTML = `
                <div class="skeleton-wrapper">
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                </div>
            `;
        } else {
            refreshBtn.classList.remove('loading');
            refreshBtn.disabled = false;
            refreshBtn.querySelector('.spinner-icon').classList.remove('spinning');
        }
    }

    function updateStatus(text, type) {
        statusText.textContent = text;
        statusIndicator.className = 'status-indicator';
        
        if (type === 'syncing') {
            statusIndicator.classList.add('pulses');
            statusIndicator.style.backgroundColor = 'var(--primary)';
        } else if (type === 'connected') {
            statusIndicator.classList.add('pulses');
            statusIndicator.style.backgroundColor = 'var(--color-feature)';
        } else if (type === 'error') {
            statusIndicator.classList.add('error');
        }
    }

    // -------------------------------------------------------------
    // Statistics & Badges Computation
    // -------------------------------------------------------------

    function updateStats() {
        let totalCount = 0;
        let featureCount = 0;
        let issueCount = 0;
        let resolvedCount = 0;
        let deprecationCount = 0;

        releaseEntries.forEach(entry => {
            entry.items.forEach(item => {
                totalCount++;
                const typeLower = item.type.toLowerCase();
                if (typeLower.includes('feature')) featureCount++;
                else if (typeLower.includes('issue') || typeLower.includes('bug')) issueCount++;
                else if (typeLower.includes('resolved') || typeLower.includes('fixed')) resolvedCount++;
                else if (typeLower.includes('deprecat')) deprecationCount++;
            });
        });

        statTotal.textContent = totalCount;
        statFeatures.textContent = featureCount;
        statIssues.textContent = issueCount + resolvedCount;

        // Update counts inside filter badges
        document.getElementById('count-all').textContent = totalCount;
        document.getElementById('count-feature').textContent = featureCount;
        document.getElementById('count-issue').textContent = issueCount;
        document.getElementById('count-resolved').textContent = resolvedCount;
        document.getElementById('count-deprecation').textContent = deprecationCount;
    }

    // -------------------------------------------------------------
    // Filtering, Sorting & Rendering
    // -------------------------------------------------------------

    function renderApp() {
        const processedGroups = getFilteredAndSortedData();

        if (processedGroups.length === 0) {
            renderEmptyState('No release notes match your filters or search query.');
            return;
        }

        notesContainer.innerHTML = '';

        processedGroups.forEach(group => {
            const groupSection = document.createElement('section');
            groupSection.className = 'date-group';

            const groupHeader = document.createElement('div');
            groupHeader.className = 'date-group-header';
            groupHeader.innerHTML = `
                <h3 class="date-group-title">${group.date}</h3>
                <div class="date-group-line"></div>
            `;
            groupSection.appendChild(groupHeader);

            group.items.forEach(item => {
                const card = document.createElement('div');
                card.className = 'note-card';

                const typeClass = getItemTypeClass(item.type);

                card.innerHTML = `
                    <div class="card-header">
                        <span class="type-badge ${typeClass}">${item.type}</span>
                        <span class="card-date">${group.date}</span>
                    </div>
                    <div class="card-body">
                        ${item.description}
                    </div>
                    <div class="card-actions">
                        <a href="${group.link}" target="_blank" rel="noopener noreferrer" class="doc-link">
                            <span>View details</span>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                <polyline points="15 3 21 3 21 9"></polyline>
                                <line x1="10" y1="14" x2="21" y2="3"></line>
                            </svg>
                        </a>
                        <button class="btn btn-card-tweet" data-type="${item.type}" data-date="${group.date}" data-link="${group.link}">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Tweet</span>
                        </button>
                    </div>
                `;

                // Add tweet handler
                card.querySelector('.btn-card-tweet').addEventListener('click', (e) => {
                    const btn = e.currentTarget;
                    const type = btn.getAttribute('data-type');
                    const date = btn.getAttribute('data-date');
                    const link = btn.getAttribute('data-link');
                    // Fetch description text directly from card-body
                    const bodyHtml = card.querySelector('.card-body').innerHTML;
                    
                    openTweetModal(type, date, bodyHtml, link);
                });

                groupSection.appendChild(card);
            });

            notesContainer.appendChild(groupSection);
        });
    }

    function getFilteredAndSortedData() {
        let results = [];

        // 1. Filter
        releaseEntries.forEach(entry => {
            let matchingItems = [];

            entry.items.forEach(item => {
                // Type filter
                const typeLower = item.type.toLowerCase();
                let matchesType = false;

                if (activeFilter === 'all') {
                    matchesType = true;
                } else if (activeFilter === 'feature' && typeLower.includes('feature')) {
                    matchesType = true;
                } else if (activeFilter === 'issue' && (typeLower.includes('issue') || typeLower.includes('bug'))) {
                    matchesType = true;
                } else if (activeFilter === 'resolved' && (typeLower.includes('resolved') || typeLower.includes('fixed'))) {
                    matchesType = true;
                } else if (activeFilter === 'deprecation' && typeLower.includes('deprecat')) {
                    matchesType = true;
                }

                if (!matchesType) return;

                // Search query
                if (searchQuery) {
                    const plainDesc = stripHtml(item.description).toLowerCase();
                    const query = searchQuery.toLowerCase();
                    const matchesSearch = plainDesc.includes(query) || 
                                          item.type.toLowerCase().includes(query) || 
                                          entry.date.toLowerCase().includes(query);
                    if (!matchesSearch) return;
                }

                matchingItems.push(item);
            });

            if (matchingItems.length > 0) {
                results.push({
                    date: entry.date,
                    updated: entry.updated,
                    link: entry.link,
                    items: matchingItems
                });
            }
        });

        // 2. Sort
        results.sort((a, b) => {
            const dateA = new Date(a.updated);
            const dateB = new Date(b.updated);
            return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
        });

        return results;
    }

    function getItemTypeClass(type) {
        const typeLower = type.toLowerCase();
        if (typeLower.includes('feature')) return 'feature';
        if (typeLower.includes('issue') || typeLower.includes('bug')) return 'issue';
        if (typeLower.includes('resolved') || typeLower.includes('fixed')) return 'resolved';
        if (typeLower.includes('deprecat')) return 'deprecation';
        return 'update';
    }

    function renderEmptyState(message) {
        notesContainer.innerHTML = `
            <div class="empty-state">
                <svg class="empty-state-icon" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                </svg>
                <h3>No Updates Found</h3>
                <p>${message}</p>
            </div>
        `;
    }

    // -------------------------------------------------------------
    // Helper Functions
    // -------------------------------------------------------------

    function stripHtml(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return doc.body.textContent || "";
    }

    function showToast(message, duration = 3000) {
        toastMessage.textContent = message;
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    }

    // -------------------------------------------------------------
    // X / Twitter Sharing Logic
    // -------------------------------------------------------------

    function openTweetModal(type, date, descriptionHtml, link) {
        const formattedTweet = buildDefaultTweet(type, date, descriptionHtml, link);
        tweetTextarea.value = formattedTweet;
        
        // Update character count
        updateCharCount();
        
        tweetModal.classList.add('open');
        document.body.style.overflow = 'hidden';
    }

    function closeTweetModal() {
        tweetModal.classList.remove('open');
        document.body.style.overflow = '';
    }

    function buildDefaultTweet(type, date, descriptionHtml, link) {
        const header = `BigQuery ${type} Update (${date}): `;
        // Let's create an elegant, shorter link description
        const footer = `\n\nRead details: ${link} #BigQuery`;
        
        // Standardize whitespace and remove excessive text
        let cleanText = stripHtml(descriptionHtml)
            .replace(/\s+/g, ' ')
            .replace(/Learn more\b.*/gi, '') // Trim trailing standard boilerplates
            .trim();
        
        // Calculate limit for text portion
        const maxTextLen = CHAR_LIMIT - header.length - footer.length;
        
        if (cleanText.length > maxTextLen) {
            cleanText = cleanText.substring(0, maxTextLen - 3) + '...';
        }
        
        return `${header}${cleanText}${footer}`;
    }

    function updateCharCount() {
        const textLen = tweetTextarea.value.length;
        charCountSpan.textContent = textLen;

        // Format label based on limit
        charCountWrapper.className = 'char-count-wrapper';
        if (textLen > CHAR_LIMIT) {
            charCountWrapper.classList.add('error');
            btnSubmitTweet.disabled = true;
            btnSubmitTweet.style.opacity = '0.5';
        } else if (textLen > CHAR_LIMIT - 30) {
            charCountWrapper.classList.add('warning');
            btnSubmitTweet.disabled = false;
            btnSubmitTweet.style.opacity = '1';
        } else {
            btnSubmitTweet.disabled = false;
            btnSubmitTweet.style.opacity = '1';
        }

        // Animated circular progress indicator
        const percentage = Math.min((textLen / CHAR_LIMIT) * 100, 100);
        const dashoffset = RING_CIRCUMFERENCE - (percentage / 100) * RING_CIRCUMFERENCE;
        progressCircle.style.strokeDashoffset = dashoffset;
    }

    // -------------------------------------------------------------
    // Event Listeners
    // -------------------------------------------------------------

    // Refresh Btn
    refreshBtn.addEventListener('click', fetchReleaseNotes);

    // Search Input
    let searchDebounceTimer;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            searchQuery = e.target.value;
            renderApp();
        }, 150); // Fast debounce for fluid rendering
    });

    // Filtering Badges
    filterBadgesContainer.addEventListener('click', (e) => {
        const badge = e.target.closest('.badge-filter');
        if (!badge) return;

        // Toggle Active state
        document.querySelectorAll('.badge-filter').forEach(b => b.classList.remove('active'));
        badge.classList.add('active');

        activeFilter = badge.getAttribute('data-type');
        renderApp();
    });

    // Sorting
    sortSelect.addEventListener('change', (e) => {
        sortOrder = e.target.value;
        renderApp();
    });

    // Modal Close
    modalClose.addEventListener('click', closeTweetModal);
    modalBackdrop.addEventListener('click', closeTweetModal);
    btnCancelTweet.addEventListener('click', closeTweetModal);

    // Modal Textarea Count
    tweetTextarea.addEventListener('input', updateCharCount);

    // Submit Tweet (Open window)
    btnSubmitTweet.addEventListener('click', () => {
        const text = tweetTextarea.value;
        if (text.length > CHAR_LIMIT) return; // Prevent posting over limit
        
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
        showToast('Redirecting to X...');
    });
});
