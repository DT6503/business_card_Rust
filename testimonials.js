// IndexedDB для хранения отзывов
const TestimonialDB = {
    db: null,
    dbName: 'PortfolioTestimonialsDB',
    dbVersion: 1,
    storeName: 'testimonials',
    
    // Инициализация базы данных
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            
            request.onerror = (event) => {
                console.error('❌ Ошибка открытия IndexedDB:', event.target.error);
                reject(event.target.error);
            };
            
            request.onsuccess = (event) => {
                this.db = event.target.result;
                console.log('✅ IndexedDB успешно открыта');
                resolve();
            };
            
            request.onupgradeneeded = (event) => {
                console.log('🔄 Обновление базы данных...');
                const db = event.target.result;
                
                // Создаем хранилище если его нет
                if (!db.objectStoreNames.contains(this.storeName)) {
                    const store = db.createObjectStore(this.storeName, { 
                        keyPath: 'id',
                        autoIncrement: false 
                    });
                    
                    // Создаем индекс для сортировки по дате
                    store.createIndex('date', 'date', { unique: false });
                    console.log('✅ Хранилище создано');
                }
            };
        });
    },
    
    // Добавить отзыв
    async addTestimonial(testimonial) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('База данных не инициализирована'));
                return;
            }
            
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.add(testimonial);
            
            request.onsuccess = () => {
                console.log('✅ Отзыв сохранен в IndexedDB:', testimonial);
                resolve();
            };
            
            request.onerror = (event) => {
                console.error('❌ Ошибка сохранения отзыва:', event.target.error);
                reject(event.target.error);
            };
        });
    },
    
    // Получить все отзывы (отсортированные по дате)
    async getAllTestimonials() {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('База данных не инициализирована'));
                return;
            }
            
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const index = store.index('date');
            const request = index.getAll();
            
            request.onsuccess = () => {
                const testimonials = request.result;
                console.log(`📊 Загружено ${testimonials.length} отзывов из IndexedDB`);
                
                // Сортируем по дате (новые первые)
                testimonials.sort((a, b) => new Date(b.date) - new Date(a.date));
                resolve(testimonials);
            };
            
            request.onerror = (event) => {
                console.error('❌ Ошибка загрузки отзывов:', event.target.error);
                reject(event.target.error);
            };
        });
    },
    
    // Удалить все отзывы (для отладки)
    async clearAll() {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('База данных не инициализирована'));
                return;
            }
            
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.clear();
            
            request.onsuccess = () => {
                console.log('✅ Все отзывы удалены');
                resolve();
            };
            
            request.onerror = (event) => {
                console.error('❌ Ошибка удаления отзывов:', event.target.error);
                reject(event.target.error);
            };
        });
    },
    
    // Проверка поддержки IndexedDB
    isSupported() {
        return 'indexedDB' in window;
    }
};

// JavaScript для работы с отзывами
document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 Страница отзывов загружена');
    
    // Проверяем поддержку IndexedDB
    if (!TestimonialDB.isSupported()) {
        console.error('❌ IndexedDB не поддерживается браузером');
        showNotification('Ваш браузер не поддерживает сохранение отзывов', 'error');
        return;
    }
    
    // Элементы DOM
    const form = document.getElementById('testimonialForm');
    const authorNameInput = document.getElementById('authorName');
    const testimonialTextInput = document.getElementById('testimonialText');
    const ratingInput = document.getElementById('rating');
    const stars = document.querySelectorAll('.star');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.getElementById('btnText');
    const btnLoader = document.getElementById('btnLoader');
    const testimonialsContainer = document.getElementById('testimonialsContainer');
    const notification = document.getElementById('notification');
    
    let selectedRating = 0;
    
    // Инициализация базы данных
    try {
        await TestimonialDB.init();
        console.log('✅ База данных готова');
    } catch (error) {
        console.error('❌ Ошибка инициализации базы данных:', error);
        showNotification('Ошибка загрузки базы данных отзывов', 'error');
        return;
    }
    
    // Инициализация рейтинга
    stars.forEach(star => {
        star.addEventListener('click', function() {
            selectedRating = parseInt(this.dataset.rating);
            ratingInput.value = selectedRating;
            
            // Обновление визуального отображения звезд
            stars.forEach((s, index) => {
                if (index < selectedRating) {
                    s.classList.add('active');
                    s.textContent = '★';
                } else {
                    s.classList.remove('active');
                    s.textContent = '☆';
                }
            });
        });
        
        // Эффект при наведении
        star.addEventListener('mouseover', function() {
            const hoverRating = parseInt(this.dataset.rating);
            stars.forEach((s, index) => {
                if (index < hoverRating) {
                    s.classList.add('active');
                    s.textContent = '★';
                }
            });
        });
        
        star.addEventListener('mouseout', function() {
            stars.forEach((s, index) => {
                if (index >= selectedRating) {
                    s.classList.remove('active');
                    s.textContent = '☆';
                }
            });
        });
    });
    
    // Загрузка отзывов из IndexedDB
    async function loadTestimonials() {
        try {
            const testimonials = await TestimonialDB.getAllTestimonials();
            testimonialsContainer.innerHTML = '';
            
            if (testimonials.length === 0) {
                testimonialsContainer.innerHTML = `
                    <div class="empty-testimonials">
                        <p>Пока нет отзывов. Будьте первым!</p>
                        <p style="font-size: 0.9rem; opacity: 0.7;">Оставьте свой отзыв выше 👆</p>
                    </div>
                `;
                return;
            }
            
            testimonials.forEach(testimonial => {
                const testimonialElement = document.createElement('div');
                testimonialElement.className = 'testimonial-item';
                
                // Создание строки рейтинга
                let starsHtml = '';
                if (testimonial.rating > 0) {
                    for (let i = 1; i <= 5; i++) {
                        starsHtml += i <= testimonial.rating ? '★' : '☆';
                    }
                }
                
                testimonialElement.innerHTML = `
                    <div class="testimonial-header">
                        <div class="testimonial-author">${escapeHtml(testimonial.author)}</div>
                        <div class="testimonial-date">${formatDate(testimonial.date)}</div>
                    </div>
                    ${testimonial.rating > 0 ? `<div class="testimonial-rating">${starsHtml}</div>` : ''}
                    <div class="testimonial-text">${escapeHtml(testimonial.text)}</div>
                `;
                
                testimonialsContainer.appendChild(testimonialElement);
            });
            
            console.log(`✅ Отображено ${testimonials.length} отзывов`);
            
        } catch (error) {
            console.error('❌ Ошибка загрузки отзывов:', error);
            testimonialsContainer.innerHTML = `
                <div class="empty-testimonials">
                    <p>Ошибка загрузки отзывов</p>
                    <p style="font-size: 0.9rem; opacity: 0.7;">${error.message}</p>
                </div>
            `;
        }
    }
    
    // Обработка отправки формы
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const author = authorNameInput.value.trim();
        const text = testimonialTextInput.value.trim();
        const rating = parseInt(ratingInput.value) || 0;
        
        if (!author || !text) {
            showNotification('Пожалуйста, заполните все обязательные поля', 'error');
            return;
        }
        
        if (author.length < 2) {
            showNotification('Имя должно содержать минимум 2 символа', 'error');
            return;
        }
        
        if (text.length < 10) {
            showNotification('Отзыв должен содержать минимум 10 символов', 'error');
            return;
        }
        
        // Показать загрузку
        btnText.style.display = 'none';
        btnLoader.style.display = 'flex';
        submitBtn.disabled = true;
        
        try {
            // Создание нового отзыва
            const newTestimonial = {
                id: Date.now(), // Уникальный ID на основе времени
                author: author,
                text: text,
                rating: rating,
                date: new Date().toISOString()
            };
            
            // Сохранение в IndexedDB
            await TestimonialDB.addTestimonial(newTestimonial);
            
            // Очистка формы
            form.reset();
            ratingInput.value = 0;
            selectedRating = 0;
            
            // Сброс звезд
            stars.forEach(star => {
                star.classList.remove('active');
                star.textContent = '☆';
            });
            
            // Сброс лейблов формы
            const labels = form.querySelectorAll('.form-label');
            labels.forEach(label => {
                label.style.top = '1rem';
                label.style.left = '1rem';
                label.style.fontSize = '0.95rem';
                label.style.color = 'var(--gray)';
            });
            
            // Обновление списка отзывов
            await loadTestimonials();
            
            // Показать уведомление
            showNotification('Отзыв успешно добавлен! ✨', 'success');
            
        } catch (error) {
            console.error('❌ Ошибка сохранения отзыва:', error);
            showNotification('Ошибка сохранения отзыва. Попробуйте еще раз.', 'error');
            
        } finally {
            // Скрыть загрузку
            btnText.style.display = 'inline-block';
            btnLoader.style.display = 'none';
            submitBtn.disabled = false;
            
            // Фокус на поле имени
            authorNameInput.focus();
        }
    });
    
    // Функция показа уведомления
    function showNotification(message, type = 'success') {
        notification.textContent = message;
        notification.className = 'notification';
        
        if (type === 'error') {
            notification.style.background = '#dc2626';
            notification.style.color = 'white';
        } else {
            notification.style.background = 'var(--purple)';
            notification.style.color = 'white';
        }
        
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 4000);
    }
    
    // Функция форматирования даты
    function formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffTime = Math.abs(now - date);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) {
            return 'Сегодня';
        } else if (diffDays === 1) {
            return 'Вчера';
        } else if (diffDays < 7) {
            return `${diffDays} дня назад`;
        } else {
            return date.toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            });
        }
    }
    
    // Функция экранирования HTML
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // Загрузить отзывы при загрузке страницы
    await loadTestimonials();
    
    // Фокус на поле имени
    authorNameInput.focus();
    
    // Анимация спиннера
    const spinner = btnLoader.querySelector('.spinner');
    if (spinner) {
        let rotation = 0;
        setInterval(() => {
            rotation += 10;
            spinner.style.transform = `rotate(${rotation}deg)`;
        }, 50);
    }
    
    // Добавить кнопку для отладки (можно удалить в продакшене)
    addDebugButton();
    
    // Функция для добавления кнопки отладки
    function addDebugButton() {
        const debugBtn = document.createElement('button');
        debugBtn.textContent = '🛠️ Добавить тестовые отзывы';
        debugBtn.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: var(--purple);
            color: white;
            border: none;
            border-radius: 8px;
            padding: 8px 12px;
            font-size: 12px;
            cursor: pointer;
            z-index: 999;
            opacity: 0.7;
        `;
        
        debugBtn.addEventListener('click', async function() {
            const testTestimonials = [
                {
                    id: Date.now(),
                    author: "Александр",
                    text: "Отличный разработчик! Работа выполнена качественно и в срок.",
                    rating: 5,
                    date: new Date().toISOString()
                },
                {
                    id: Date.now() + 1,
                    author: "Екатерина",
                    text: "Профессиональный подход, внимательна к деталям. Рекомендую!",
                    rating: 4,
                    date: new Date(Date.now() - 86400000).toISOString()
                },
                {
                    id: Date.now() + 2,
                    author: "Дмитрий",
                    text: "Хорошая коммуникация и качественный код. Спасибо за работу!",
                    rating: 5,
                    date: new Date(Date.now() - 172800000).toISOString()
                }
            ];
            
            try {
                for (const testimonial of testTestimonials) {
                    await TestimonialDB.addTestimonial(testimonial);
                }
                await loadTestimonials();
                showNotification('Тестовые отзывы добавлены!', 'success');
            } catch (error) {
                showNotification('Ошибка добавления тестовых отзывов', 'error');
            }
        });
        
        document.body.appendChild(debugBtn);
    }
});
